"""Team-wide SEO views, restricted to assigned companies."""
from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import Field, HttpUrl
from sqlalchemy import (BigInteger, Column, Date, ForeignKey, Index, Integer, String,
                        Table, func, or_, select)

from . import db
from .projects import Form, Period, content, normalize, update
from .seo_stages import CONTENT_ALIASES, LINK_ALIASES, stage_column, stage_id

backlinks = Table("backlinks", db.meta,
    Column("id", Integer, primary_key=True),
    Column("client", Integer, ForeignKey("clients.id"), nullable=False),
    Column("source", String, nullable=False),
    Column("target", String, nullable=False),
    Column("anchor", String, nullable=False),
    Column("rel", String, nullable=False),
    Column("status", Integer, nullable=False),
    Column("deadline", Date),
    Column("notes", String),
    Column("period", String(7)), Column("portal", String), Column("platform", String),
    Column("document", String), Column("linking", String),
    # Store integer grosze, including explicit zeros. A missing budget has no remainder.
    Column("budget", BigInteger), Column("cost", BigInteger),
    Column("revision", Integer, nullable=False, default=1))
Index("backlinks_scope", backlinks.c.client, backlinks.c.status, backlinks.c.deadline)
Index("content_scope", content.c.client, content.c.status, content.c.deadline)


class Backlink(Form):
    source: str = Field("", max_length=2083)
    period: Period = ""
    portal: str = Field("", max_length=300)
    platform: str = Field("", max_length=200)
    document: str = Field("", max_length=2083)
    linking: str = Field("", max_length=10000)
    budget: int | None = Field(None, ge=0, le=99999999999)
    cost: int | None = Field(None, ge=0, le=99999999999)
    target: str = Field(min_length=1, max_length=2083)
    anchor: str = Field("", max_length=500)
    rel: Literal["follow", "nofollow", "sponsored", "ugc"]
    status: int = Field(ge=0, le=10)
    deadline: date | None = None
    notes: str = Field("", max_length=10000)
    revision: int = Field(1, ge=1)


def router(staff, assigned, check):
    routes = APIRouter(prefix="/api/seo")

    @routes.get("/{kind}")
    def overview(kind: Literal["content", "backlinks"], company: str = "",
                 cid: int | None = None, status: int = Query(-1, ge=-1, le=11), period: Period = "",
                 page: int = Query(1, ge=1), q: str = Query("", max_length=300),
                 user=Depends(staff)):
        with db.engine.connect() as conn:
            allowed = assigned(conn, user)
            if company and company not in allowed:
                raise HTTPException(403)
            if cid is not None:
                check(conn, user, cid)
            clients = db.clients.c
            table = content if kind == "content" else backlinks
            c = table.c
            aliases = CONTENT_ALIASES if kind == "content" else LINK_ALIASES
            stage = stage_column(c.status, aliases)
            conditions = [clients.company.in_([company] if company else allowed)]
            if cid is not None:
                conditions.append(c.client == cid)
            if kind == "content":
                search = [c.title, c.keyword, c.target]
                fields = [c.title, c.decision, c.keyword, c.brief["kind"].as_string().label("kind")]
                month = c.brief["period"].as_string()
            else:
                search = [c.source, c.anchor, c.target, c.portal, c.platform]
                month = c.period
                remainder = c.budget - func.coalesce(c.cost, 0)
                fields = [c.source, c.anchor, c.rel, c.portal, c.platform, c.budget, c.cost,
                          remainder.label("remaining")]
            if period:
                conditions.append(month == period)
            fields.append(month.label("period"))
            if q.strip():
                conditions.append(or_(*(col.icontains(q.strip(), autoescape=True)
                                        for col in [clients.name, clients.domain, *search])))
            joined = table.join(db.clients)
            totals = select(stage, func.count()).select_from(joined).where(
                *conditions).group_by(stage)
            counts = dict(conn.execute(totals).all())
            if status != -1:
                conditions.append(stage == stage_id(status, aliases))
            stmt = (select(c.id, c.client, c.revision, stage, c.deadline, c.target, *fields)
                    .select_from(joined).where(*conditions)
                    .order_by(c.deadline.asc().nulls_last(), c.id.desc())
                    .limit(25).offset((page-1)*25))
            result = {"counts": counts, "rows": [dict(row) for row in conn.execute(stmt).mappings()]}
            if kind == "backlinks":
                result["remaining"] = conn.scalar(select(func.sum(remainder)).select_from(
                    joined).where(*conditions)) or 0
            return result

    @routes.get("/backlinks/{cid}/{item}")
    def details(cid: int, item: int, user=Depends(staff)):
        with db.engine.connect() as conn:
            check(conn, user, cid)
            row = conn.execute(select(backlinks).where(
                backlinks.c.client == cid, backlinks.c.id == item)).mappings().first()
            if not row:
                raise HTTPException(404)
            return dict(row, status=stage_id(row["status"], LINK_ALIASES))

    @routes.post("/backlinks/{cid}")
    @routes.put("/backlinks/{cid}/{item}")
    def write(cid: int, data: Backlink, item: int | None = None, user=Depends(staff)):
        with db.engine.begin() as conn:
            project = check(conn, user, cid)
            data.status = stage_id(data.status, LINK_ALIASES)
            if data.document:
                data.document = normalize(data.document)
            if data.source:
                data.source = normalize(data.source)
                source = HttpUrl(data.source).host
                root = (project.domain or "").lower().removeprefix("www.")
                if root and (source == root or source.endswith("." + root)):
                    raise HTTPException(422)
            elif not data.portal or data.status in (2, 3):
                raise HTTPException(422)
            data.target = normalize(data.target, project.domain)
            if item is not None:
                return update(conn, backlinks, cid, item, dict(data.model_dump(exclude_unset=True),
                                                              revision=data.revision))
            result = conn.execute(backlinks.insert().values(
                client=cid, **data.model_dump(exclude={"revision"})))
            return result.inserted_primary_key[0]

    @routes.delete("/backlinks/{cid}/{item}")
    def remove(cid: int, item: int, revision: int, user=Depends(staff)):
        with db.engine.begin() as conn:
            check(conn, user, cid)
            result = conn.execute(backlinks.delete().where(
                backlinks.c.client == cid, backlinks.c.id == item,
                backlinks.c.revision == revision))
            if not result.rowcount:
                raise HTTPException(409)

    return routes
