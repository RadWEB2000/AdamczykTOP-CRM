"""Personal dashboard. All reads are scoped to the session and selected company."""
import json
import os
import secrets
from datetime import datetime, timedelta
from typing import Literal
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from fastapi import APIRouter, Depends, Header, HTTPException, Query
from pydantic import Field, HttpUrl
from sqlalchemy import (BigInteger, Column, ForeignKey, Integer, String, Table,
                        case, func, or_, select)

from . import db, portal, tracking
from .projects import Form, content

goals = Table("work_goals", db.meta,
    Column("email", String, primary_key=True),
    Column("company", String, primary_key=True),
    Column("month", String, primary_key=True),
    Column("hours", Integer, nullable=False),
    Column("target", Integer))

reads = Table("thread_reads", db.meta,
    Column("email", String, primary_key=True),
    Column("client", Integer, ForeignKey("clients.id"), primary_key=True),
    Column("channel", String, primary_key=True),
    Column("last", Integer, nullable=False))

signals = Table("project_signals", db.meta,
    Column("client", Integer, ForeignKey("clients.id"), primary_key=True),
    Column("source", String, primary_key=True),
    Column("reference", String, primary_key=True),
    Column("title", String, nullable=False),
    Column("severity", String, nullable=False),
    Column("url", String),
    Column("updated", BigInteger, nullable=False))

class Goal(Form):
    company: str = ""
    month: str = Field(pattern=r"^[1-9][0-9]{3}-(0[1-9]|1[0-2])$")
    hours: int = Field(ge=1, le=744)
    target: int | None = Field(None, ge=1, le=100000)

class Signal(Form):
    source: Literal["cms", "google", "ticket"]
    reference: str = Field(min_length=1, max_length=128)
    title: str = Field("", max_length=240)
    severity: Literal["critical", "warning", "info", "resolved"]
    url: HttpUrl | None = None

def project_keys():
    return json.loads(os.getenv("CRM_PROJECT_KEYS") or "{}")

def set_signal(conn, cid, source, reference, title="", severity="resolved", url=None):
    c = signals.c
    conn.execute(signals.delete().where(c.client == cid, c.source == source, c.reference == reference))
    if severity != "resolved":
        conn.execute(signals.insert().values(client=cid, source=source, reference=reference,
                     title=title, severity=severity, url=url, updated=tracking.now()))

def periods(now, zone):
    midnight = datetime.fromtimestamp(now / 1000, zone).replace(hour=0, minute=0, second=0, microsecond=0)
    return [int(d.timestamp() * 1000) for d in (
        midnight, midnight - timedelta(days=midnight.weekday()), midnight.replace(day=1))]

def work_time(conn, email, companies, starts):
    # Live timers come from the existing /time snapshot. Count only finished entries here.
    e = tracking.entries.c
    def elapsed(start):
        return func.sum(case(
            (e.started >= start, e.duration),
            (e.manual.is_(True), 0),
            (e.started + e.duration > start, e.started + e.duration - start),
            else_=0))
    stmt = select(*(elapsed(start) for start in starts)).select_from(
        tracking.entries.join(db.tasks).join(db.clients)).where(
            e.email == email, e.duration.is_not(None), db.clients.c.company.in_(companies),
            e.started + e.duration > min(starts))
    return [int(value or 0) for value in conn.execute(stmt).one()]

def unread(conn, email, ids):
    c, r = db.comments.c, reads.c
    channel = func.coalesce(c.channel, "client")
    pending = select(c.client, channel.label("channel"), func.max(c.id).label("last"),
                     func.count().label("count")).select_from(
        db.comments.join(db.clients).outerjoin(reads, (r.client == c.client) &
            (r.email == email) & (r.channel == channel))).where(
        c.client.in_(ids), or_(c.sender.is_(None), c.sender != email),
        or_(channel == "client", channel == "team:" + db.clients.c.company),
        c.id > func.coalesce(r.last, 0)).group_by(c.client, channel).subquery()
    stmt = select(pending, c.author, func.substr(c.body, 1, 150).label("body")).join(
        db.comments, c.id == pending.c.last).order_by(pending.c.last.desc())
    return [dict(row, channel="client" if row.channel == "client" else "team")
            for row in conn.execute(stmt).mappings()]

def router(staff, assigned, check, chat_channel):
    routes = APIRouter(prefix="/api/overview")

    @routes.get("")
    def overview(company: str = "", zone: str = Query("Europe/Warsaw", max_length=80), user=Depends(staff)):
        now = tracking.now()
        try:
            tz = ZoneInfo(zone)
        except (ValueError, ZoneInfoNotFoundError):
            raise HTTPException(422)
        starts = periods(now, tz)
        today = datetime.fromtimestamp(now / 1000, tz).date()
        with db.engine.connect() as conn:
            allowed = assigned(conn, user)
            if company and company not in allowed:
                raise HTTPException(403)
            scope = [company] if company else allowed
            c, k = db.clients.c, db.tasks.c
            owned = select(k.client).where(k.owner == user.email, k.status.not_in([3,6]))
            projects = conn.execute(select(c.id,c.ga,c.gsc).where(c.company.in_(scope),
                or_(c.manager == user.email, c.specialist == user.email, c.id.in_(owned)))).all()
            ids = [row.id for row in projects]
            g = goals.c
            goal = conn.execute(select(g.hours, g.target).where(g.email == user.email,
                g.company == company, g.month == today.isoformat()[:7])).mappings().first()
            s = signals.c
            issues = [dict(row) for row in conn.execute(select(signals).where(
                s.client.in_(ids)).order_by(s.updated.desc())).mappings()]
            d = db.daily.c
            latest = dict(conn.execute(select(d.client,func.max(d.day)).where(
                d.client.in_(ids)).group_by(d.client)).all())
            connected = [p.id for p in projects if p.gsc or p.ga]
            stale = [cid for cid in connected if not latest.get(cid) or
                     latest[cid] < today - timedelta(days=3)]
            approvals = []
            for table, kind in [(portal.changes, "changes"), (content, "content")]:
                a = table.c
                query = select(a.client,a.title).where(a.client.in_(ids), a.decision.is_(None))
                if kind == "content":
                    query = query.where(a.status == 3)
                approvals.extend(dict(row,kind=kind) for row in conn.execute(query.order_by(a.id)).mappings())
            keys = project_keys()
            return dict(clients=ids, starts=starts, totals=work_time(conn,user.email,scope,starts),
                        month=today.isoformat()[:7], goal=dict(goal) if goal else None,
                        approvals=approvals, messages=unread(conn,user.email,ids),
                        issues=issues, stale=stale, google=len(connected),
                        hooks=sum(bool(keys.get(str(cid))) for cid in ids))

    @routes.put("/goal")
    def goal(data: Goal, user=Depends(staff)):
        with db.engine.begin() as conn:
            if data.company and data.company not in assigned(conn, user):
                raise HTTPException(403)
            g = goals.c
            conn.execute(goals.delete().where(g.email == user.email,
                         g.company == data.company, g.month == data.month))
            conn.execute(goals.insert().values(email=user.email, **data.model_dump()))

    @routes.post("/read/{item}")
    def mark_read(item: int, user=Depends(staff)):
        with db.engine.begin() as conn:
            c, r = db.comments.c, reads.c
            row = conn.execute(select(c.client,c.channel).where(c.id == item)).first()
            if not row:
                raise HTTPException(404)
            project = check(conn,user,row.client)
            channel = row.channel or "client"
            if channel not in ("client",chat_channel(user,project,"team")):
                raise HTTPException(403)
            conn.execute(select(db.users.c.email).where(db.users.c.email==user.email).with_for_update())
            match = (r.email == user.email) & (r.channel == channel) & (r.client == row.client)
            last = conn.scalar(select(r.last).where(match))
            if last is None:
                conn.execute(reads.insert().values(email=user.email, client=row.client, channel=channel,last=item))
            elif item > last:
                conn.execute(reads.update().where(match).values(last=item))

    @routes.post("/signals/{cid}")
    def signal(cid: int, data: Signal, x_project_key: str = Header("")):
        expected = project_keys().get(str(cid))
        if not expected or not secrets.compare_digest(x_project_key.encode(), expected.encode()):
            raise HTTPException(403)
        if data.severity != "resolved" and not data.title:
            raise HTTPException(422)
        if data.url and data.url.scheme != "https":
            raise HTTPException(422)
        with db.engine.begin() as conn:
            if not conn.scalar(select(db.clients.c.id).where(db.clients.c.id == cid).with_for_update()):
                raise HTTPException(404)
            set_signal(conn,cid,**data.model_dump(mode="json"))

    return routes
