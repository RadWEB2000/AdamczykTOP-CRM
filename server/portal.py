"""Client-facing project updates and decisions, independent of internal tasks."""
import time
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import Field
from sqlalchemy import (Column, ForeignKey, Integer, JSON, String, Table,
                        UniqueConstraint, select)

from . import db
from .db import knowledge
from .projects import Form, content, lookup, shared_content, update

summaries = Table("monthly_summaries", db.meta,
    Column("id", Integer, primary_key=True),
    Column("client", Integer, ForeignKey("clients.id"), nullable=False),
    Column("month", String(7), nullable=False),
    Column("body", String, nullable=False),
    Column("revision", Integer, nullable=False, default=1),
    UniqueConstraint("client", "month"), sqlite_autoincrement=True)

changes = Table("change_requests", db.meta,
    Column("id", Integer, primary_key=True),
    Column("client", Integer, ForeignKey("clients.id"), index=True, nullable=False),
    Column("title", String, nullable=False), Column("body", String, nullable=False),
    Column("decision", JSON(none_as_null=True)),
    Column("revision", Integer, nullable=False, default=1), sqlite_autoincrement=True)


class KnowledgePage(Form):
    folder: str = Field(min_length=1, max_length=240)
    title: str = Field(min_length=1, max_length=240)
    body: str = Field(min_length=1, max_length=100000)


class KnowledgeEdit(KnowledgePage):
    revision: int = Field(ge=1)


class Summary(Form):
    month: str = Field(pattern=r"^[1-9][0-9]{3}-(0[1-9]|1[0-2])$")
    body: str = Field(min_length=1, max_length=50000)
    revision: int = Field(default=1, ge=1)


class Change(Form):
    title: str = Field(min_length=1, max_length=240)
    body: str = Field(min_length=1, max_length=10000)


class Decision(Form):
    revision: int = Field(ge=1)
    approved: bool = Field(strict=True)
    note: str = Field(default="", max_length=2000)


def router(require, staff, check):
    routes = APIRouter(prefix="/api/portal/{cid}")

    @routes.get("")
    def overview(cid: int, user=Depends(require)):
        with db.engine.connect() as conn:
            project = check(conn, user, cid)
            def rows(stmt):
                return [dict(row) for row in conn.execute(stmt).mappings()]

            u = db.users.c
            people = rows(select(u.name, u.email).where(
                u.email.in_([project.manager, project.specialist]), u.role != "client"))
            contacts = {p["email"]: p for p in people}
            c = content.c
            return dict(
                service=contacts.get(project.manager), specialist=contacts.get(project.specialist),
                summaries=rows(select(summaries).where(summaries.c.client == cid)
                               .order_by(summaries.c.month.desc())),
                changes=rows(select(changes).where(changes.c.client == cid)
                             .order_by(changes.c.id.desc())),
                articles=rows(select(c.id, c.title, c.revision, c.status, c.decision)
                              .where(c.client == cid, shared_content()).order_by(c.id.desc())))

    @routes.get("/knowledge")
    def list_knowledge(cid: int, user=Depends(require)):
        with db.engine.connect() as conn:
            check(conn, user, cid)
            k = knowledge.c
            stmt = select(k.id, k.folder, k.title).where(k.client == cid).order_by(k.folder, k.title, k.id)
            return [dict(row) for row in conn.execute(stmt).mappings()]

    @routes.get("/knowledge/{item}")
    def read_knowledge(cid: int, item: int, user=Depends(require)):
        with db.engine.connect() as conn:
            check(conn, user, cid)
            return dict(lookup(conn, knowledge, cid, item))

    @routes.post("/knowledge")
    def add_knowledge(cid: int, data: KnowledgePage, user=Depends(staff)):
        with db.engine.begin() as conn:
            check(conn, user, cid)
            return conn.execute(knowledge.insert().values(
                client=cid, **data.model_dump())).inserted_primary_key[0]

    @routes.put("/knowledge/{item}")
    def edit_knowledge(cid: int, item: int, data: KnowledgeEdit, user=Depends(staff)):
        with db.engine.begin() as conn:
            check(conn, user, cid)
            return update(conn, knowledge, cid, item, data.model_dump())

    @routes.post("/summaries")
    @routes.put("/summaries/{item}")
    def publish(cid: int, data: Summary, item: int | None = None, user=Depends(staff)):
        with db.engine.begin() as conn:
            check(conn, user, cid)
            if item is not None:
                return update(conn, summaries, cid, item, data.model_dump())
            return conn.execute(summaries.insert().values(
                client=cid, month=data.month, body=data.body)).inserted_primary_key[0]

    @routes.post("/changes")
    def propose(cid: int, data: Change, user=Depends(staff)):
        with db.engine.begin() as conn:
            check(conn, user, cid)
            return conn.execute(changes.insert().values(
                client=cid, **data.model_dump())).inserted_primary_key[0]

    @routes.delete("/{kind}/{item}")
    def withdraw(cid: int, kind: Literal["summaries", "changes", "knowledge"], item: int,
                 revision: int, user=Depends(staff)):
        with db.engine.begin() as conn:
            check(conn, user, cid)
            table = {"summaries": summaries, "changes": changes, "knowledge": knowledge}[kind]
            c = table.c
            stmt = table.delete().where(c.client == cid, c.id == item, c.revision == revision)
            if table is changes:
                stmt = stmt.where(c.decision.is_(None))
            if not conn.execute(stmt).rowcount:
                raise HTTPException(409)

    @routes.post("/{kind}/{item}/decision")
    def decide(cid: int, kind: Literal["articles", "changes"], item: int,
               data: Decision, user=Depends(require)):
        if user.role != "client":
            raise HTTPException(403)
        with db.engine.begin() as conn:
            check(conn, user, cid)
            table = changes if kind == "changes" else content
            row = lookup(conn, table, cid, item, lock=True)
            if row.decision or (table is content and row.status != 3):
                raise HTTPException(409)
            values = dict(revision=data.revision, decision=dict(approved=data.approved,
                          note=data.note, author=user.name, created=time.time()))
            if table is content:
                # A decision never publishes an article. Keep the existing editorial stages.
                values["status"] = 2 if data.approved else 11
            return update(conn, table, cid, item, values)

    return routes
