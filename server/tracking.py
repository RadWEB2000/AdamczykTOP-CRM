"""Task time entries. Timestamps and durations are in milliseconds."""
from time import time_ns

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import (BigInteger, Boolean, Column, ForeignKey, Index, Integer, String,
                        Table, case, func, select)

from . import db

entries = Table("time_entries", db.meta,
    Column("id", Integer, primary_key=True),
    Column("task", Integer, ForeignKey("tasks.id"), nullable=False, index=True),
    Column("email", String, nullable=False),
    Column("name", String, nullable=False),
    Column("started", BigInteger, nullable=False),
    Column("duration", BigInteger),
    Column("manual", Boolean),
    sqlite_autoincrement=True)
c = entries.c
Index("one_running_timer", c.email, unique=True,
      sqlite_where=c.duration.is_(None), postgresql_where=c.duration.is_(None))


def now():
    return time_ns() // 1_000_000


def finish(conn, *conditions, at=None):
    instant = now() if at is None else at
    elapsed = case((c.started > instant, 0), else_=instant-c.started)
    return conn.execute(entries.update().where(
        c.duration.is_(None), *conditions).values(duration=elapsed)).rowcount


def stop_for_task(conn, task):
    finish(conn, c.task == task)


def stop_for_user(conn, email, keep_companies=None):
    conditions = [c.email == email]
    if keep_companies:
        allowed = select(db.tasks.c.id).join(db.clients).where(db.clients.c.company.in_(keep_companies))
        conditions.append(~c.task.in_(allowed))
    finish(conn, *conditions)


def stop_for_client(conn, client):
    finish(conn, c.task.in_(select(db.tasks.c.id).where(db.tasks.c.client == client)))


class Duration(BaseModel):
    seconds: int = Field(ge=1, le=31536000)


class Stop(BaseModel):
    entry: int


def router(staff, assigned, check_task):
    routes = APIRouter(prefix="/api/time")

    @routes.get("")
    def summary(user=Depends(staff)):
        with db.engine.connect() as conn:
            allowed = assigned(conn, user)
            scope = entries.join(db.tasks).join(db.clients)
            access = db.clients.c.company.in_(allowed)
            totals = select(c.task, func.sum(c.duration)).select_from(scope).where(
                access, c.duration.is_not(None)).group_by(c.task)
            active = select(c.task, c.id, c.started, (c.email == user.email).label("mine")).select_from(
                scope).where(access, c.duration.is_(None))
            return dict(totals={task: int(ms) for task, ms in conn.execute(totals)},
                        active=[dict(row) for row in conn.execute(active).mappings()], now=now())

    @routes.get("/{task}")
    def history(task: int, user=Depends(staff)):
        with db.engine.connect() as conn:
            check_task(conn, user, task)
            # Group by account without exposing addresses to other team members.
            person = func.min(c.id).over(partition_by=c.email).label("person")
            stmt = select(c.id, c.started, c.duration, c.name, person, (c.email == user.email).label("mine")
                          ).where(c.task == task).order_by(c.id.desc())
            return [dict(row) for row in conn.execute(stmt).mappings()]

    @routes.post("/{task}/start")
    def start(task: int, user=Depends(staff)):
        with db.engine.begin() as conn:
            # Serialize switches by account. A unique index also protects concurrent starts.
            if not conn.scalar(select(db.users.c.email).where(
                    db.users.c.email == user.email).with_for_update()):
                raise HTTPException(403)
            check_task(conn, user, task)
            instant = now()
            finish(conn, c.email == user.email, c.task != task, at=instant)
            existing = conn.scalar(select(c.id).where(
                c.email == user.email, c.task == task, c.duration.is_(None)))
            if existing is not None:
                return existing
            return conn.execute(entries.insert().values(
                task=task, email=user.email, name=user.name, started=instant)).inserted_primary_key[0]

    @routes.post("/{task}/stop")
    def stop(task: int, data: Stop, user=Depends(staff)):
        with db.engine.begin() as conn:
            check_task(conn, user, task)
            if not finish(conn, c.id == data.entry, c.task == task, c.email == user.email):
                raise HTTPException(409)

    @routes.post("/{task}/entries")
    def add(task: int, data: Duration, user=Depends(staff)):
        with db.engine.begin() as conn:
            check_task(conn, user, task)
            return conn.execute(entries.insert().values(
                task=task, email=user.email, name=user.name, started=now(),
                duration=data.seconds*1000, manual=True)).inserted_primary_key[0]

    @routes.put("/{task}/entries/{entry}")
    def correct(task: int, entry: int, data: Duration, user=Depends(staff)):
        with db.engine.begin() as conn:
            check_task(conn, user, task)
            result = conn.execute(entries.update().where(
                c.id == entry, c.task == task, c.email == user.email,
                c.duration.is_not(None)).values(duration=data.seconds*1000, manual=True))
            if not result.rowcount:
                raise HTTPException(404)

    @routes.delete("/{task}/entries/{entry}")
    def remove(task: int, entry: int, user=Depends(staff)):
        with db.engine.begin() as conn:
            check_task(conn, user, task)
            result = conn.execute(entries.delete().where(
                c.id == entry, c.task == task, c.email == user.email, c.duration.is_not(None)))
            if not result.rowcount:
                raise HTTPException(404)

    return routes
