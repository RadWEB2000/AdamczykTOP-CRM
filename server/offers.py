"""Internal SEO proposals. Recipient details are snapshots, including for prospects."""
from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import Field
from sqlalchemy import (Column, Date, Index, Integer, JSON, String, Table,
                        or_, select)

from . import db
from .projects import Form

offers = Table("offers", db.meta,
    Column("id", Integer, primary_key=True),
    Column("company", String, nullable=False),
    Column("recipient", String, nullable=False),
    Column("domain", String, nullable=False),
    Column("title", String, nullable=False),
    Column("expires", Date, nullable=False),
    Column("currency", String, nullable=False),
    Column("lines", JSON, nullable=False),
    Column("content", JSON),
    Column("notes", String, nullable=False),
    Column("revision", Integer, nullable=False, default=1),
    sqlite_autoincrement=True)
c = offers.c
Index("offers_scope", c.company, c.id)


class Line(Form):
    service: str = Field(min_length=1, max_length=200)
    description: str | None = Field(None, max_length=1200)
    quantity: int = Field(ge=1, le=9999)
    # Store integer minor units, never floating point prices.
    price: int = Field(ge=0, le=999999999)
    period: Literal["once", "monthly"]


class Section(Form):
    heading: str = Field("", max_length=120)
    body: str = Field("", max_length=6000)


class Content(Form):
    author: str = Field("", max_length=200)
    sections: list[Section] = Field(default_factory=list, max_length=20)
    subject: str | None = Field(None, max_length=600)
    email: str | None = Field(None, max_length=8000)


class Offer(Form):
    company: str
    recipient: str = Field(min_length=1, max_length=200)
    domain: str = Field("", max_length=255)
    title: str = Field(min_length=1, max_length=180)
    expires: date
    currency: Literal["PLN", "EUR", "USD"]
    lines: list[Line] = Field(min_length=1, max_length=50)
    content: Content | None = None
    notes: str = Field("", max_length=8000)
    revision: int = Field(1, ge=1)

    def values(self):
        # Older clients omit content. Keep existing sections on those updates.
        return self.model_dump(exclude={"revision"}, exclude_none=True)


def router(staff, assigned):
    routes = APIRouter(prefix="/api/offers")

    @routes.get("")
    def listing(company: str = "", q: str = Query("", max_length=200),
                page: int = Query(1, ge=1), user=Depends(staff)):
        with db.engine.connect() as conn:
            allowed = assigned(conn, user)
            if company and company not in allowed:
                raise HTTPException(403)
            stmt = select(c.id, c.company, c.recipient, c.domain, c.title, c.expires).where(
                c.company.in_([company] if company else allowed))
            if q.strip():
                stmt = stmt.where(or_(*(col.icontains(q.strip(), autoescape=True)
                                       for col in (c.recipient, c.title, c.domain))))
            rows = conn.execute(stmt.order_by(c.id.desc()).limit(21).offset(20*(page-1))).mappings().all()
            return dict(rows=[dict(r) for r in rows[:20]], more=len(rows)>20)

    @routes.get("/{item}")
    def details(item: int, user=Depends(staff)):
        with db.engine.connect() as conn:
            row = conn.execute(select(offers).where(
                c.id == item, c.company.in_(assigned(conn, user)))).mappings().first()
            if not row:
                raise HTTPException(404)
            return dict(row)

    @routes.post("")
    def create(data: Offer, user=Depends(staff)):
        with db.engine.begin() as conn:
            if data.company not in assigned(conn, user):
                raise HTTPException(403)
            key = conn.execute(offers.insert().values(
                **data.values())).inserted_primary_key[0]
            return dict(id=key, revision=1)

    @routes.put("/{item}")
    def edit(item: int, data: Offer, user=Depends(staff)):
        with db.engine.begin() as conn:
            if data.company not in assigned(conn, user):
                raise HTTPException(403)
            stmt = offers.update().where(c.id == item, c.company == data.company,
                                         c.revision == data.revision)
            if not conn.execute(stmt.values(**data.values(),
                                            revision=data.revision+1)).rowcount:
                raise HTTPException(409)
            return dict(id=item, revision=data.revision+1)

    @routes.delete("/{item}")
    def remove(item: int, revision: int, user=Depends(staff)):
        with db.engine.begin() as conn:
            stmt = offers.delete().where(c.id == item, c.company.in_(assigned(conn, user)),
                                         c.revision == revision)
            if not conn.execute(stmt).rowcount:
                raise HTTPException(409)
            return True

    return routes
