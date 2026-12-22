"""Team-wide SEO views, restricted to assigned companies."""
from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import Field, HttpUrl
from sqlalchemy import (Column, Date, ForeignKey, Index, Integer, String,
                        Table, func, or_, select)

from . import db
from .projects import Form, content, normalize, update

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
    Column("revision", Integer, nullable=False, default=1))
Index("backlinks_scope", backlinks.c.client, backlinks.c.status, backlinks.c.deadline)
Index("content_scope", content.c.client, content.c.status, content.c.deadline)


class Backlink(Form):
    source: str = Field(min_length=1, max_length=2083)
    target: str = Field(min_length=1, max_length=2083)
    anchor: str = Field("", max_length=500)
    rel: Literal["follow", "nofollow", "sponsored", "ugc"]
    status: int = Field(ge=0, le=3)
    deadline: date | None = None
    notes: str = Field("", max_length=10000)
    revision: int = Field(1, ge=1)


def router(staff, assigned, check):
    routes = APIRouter(prefix="/api/seo")

    @routes.get("/{kind}")
    def overview(kind: Literal["content", "backlinks"], company: str = "",
                 cid: int | None = None, status: int = Query(-1, ge=-1, le=4),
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
            conditions = [clients.company.in_([company] if company else allowed)]
            if cid is not None:
                conditions.append(c.client == cid)
            if kind == "content":
                search = [c.title, c.keyword, c.target]
                fields = [c.title, c.keyword]
            else:
                search = [c.source, c.anchor, c.target]
                fields = [c.source, c.anchor, c.rel]
            if q.strip():
                conditions.append(or_(*(col.icontains(q.strip(), autoescape=True)
                                        for col in [clients.name, clients.domain, *search])))
            joined = table.join(db.clients)
            totals = select(c.status, func.count()).select_from(joined).where(
                *conditions).group_by(c.status)
            counts = dict(conn.execute(totals).all())
            if status != -1:
                conditions.append(c.status == status)
            stmt = (select(c.id, c.client, c.revision, c.status, c.deadline, c.target, *fields)
                    .select_from(joined).where(*conditions)
                    .order_by(c.deadline.asc().nulls_last(), c.id.desc())
                    .limit(25).offset((page-1)*25))
            return {"counts": counts, "rows": [dict(row) for row in conn.execute(stmt).mappings()]}

    @routes.get("/backlinks/{cid}/{item}")
    def details(cid: int, item: int, user=Depends(staff)):
        with db.engine.connect() as conn:
            check(conn, user, cid)
            row = conn.execute(select(backlinks).where(
                backlinks.c.client == cid, backlinks.c.id == item)).mappings().first()
            if not row:
                raise HTTPException(404)
            return dict(row)

    @routes.post("/backlinks/{cid}")
    @routes.put("/backlinks/{cid}/{item}")
    def write(cid: int, data: Backlink, item: int | None = None, user=Depends(staff)):
        with db.engine.begin() as conn:
            project = check(conn, user, cid)
            data.source = normalize(data.source)
            source = HttpUrl(data.source).host
            root = project.domain.lower().removeprefix("www.")
            if source == root or source.endswith("." + root):
                raise HTTPException(422)
            data.target = normalize(data.target, project.domain)
            if item is not None:
                return update(conn, backlinks, cid, item, data.model_dump())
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
