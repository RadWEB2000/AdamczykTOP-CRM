from contextlib import asynccontextmanager
from datetime import date, timedelta
from typing import Literal, Annotated
from pathlib import Path
import logging
import secrets
import time
import hashlib

from fastapi import FastAPI, Request, Response, HTTPException, Depends
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, ConfigDict
from sqlalchemy import select, func
from sqlalchemy.exc import IntegrityError
from google.oauth2 import id_token
from google.auth.transport.requests import Request as GoogleRequest
from .db import (engine, init, admin, demo, google_id, companies, clients, users,
                 sessions, tasks, pages, comments, daily, memberships, domains)
from .google_data import fetch, sitemap_health
from . import overview, connectors
from .projects import router as project_router
from .seo import router as seo_router
from . import tracking, offers, task_plans, portal

@asynccontextmanager
async def lifespan(app):
    init()
    yield

app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None)

@app.middleware("http")
async def protect(req: Request, call_next):
    if demo and req.url.hostname not in ("localhost", "127.0.0.1", "::1"):
        return JSONResponse({},403)
    if req.method not in ("GET","HEAD") and req.headers.get("x-crm") != "1":
        return JSONResponse({},403)
    res = await call_next(req)
    res.headers["X-Frame-Options"]="DENY"
    res.headers["Cache-Control"]="no-store"
    return res

@app.exception_handler(IntegrityError)
async def conflict(req, exc):
    return JSONResponse({},409)

def digest(req):
    return hashlib.sha256(req.cookies.get("crm","").encode()).hexdigest()

def active(req):
    with engine.connect() as db:
        return db.execute(select(users).join(sessions).where(
            sessions.c.token==digest(req), sessions.c.expires>time.time())).mappings().first()

def require(req:Request):
    user = active(req)
    if not user:
        raise HTTPException(401)
    return user

def staff(user=Depends(require)):
    if user.role=="client":
        raise HTTPException(403)
    return user

def administrator(user=Depends(staff)):
    if user.role!="admin":
        raise HTTPException(403)
    return user

def assigned(db, user):
    if not user or user.role == "client":
        return []
    if user.role == "admin":
        return companies
    selected = set(db.scalars(select(memberships.c.company).where(memberships.c.email == user.email)))
    return [c for c in companies if c in selected]

def profile(user):
    return {k:user[k] for k in ("name","role","position","email","client")} if user else None

@app.get("/api/session")
def session(req:Request):
    user = active(req)
    with engine.connect() as db:
        return dict(user=profile(user), demo=demo, googleId=google_id, companies=assigned(db, user))

class Login(BaseModel):
    credential: str

@app.post("/api/login")
def login(data:Login, res:Response):
    if demo:
        email = data.credential
    elif google_id and admin:
        try:
            token=id_token.verify_oauth2_token(data.credential, GoogleRequest(), google_id)
            if token.get("email_verified") is not True:
                raise ValueError()
            email=token["email"].lower()
        except (ValueError,KeyError):
            raise HTTPException(403)
    else:
        raise HTTPException(503)
    with engine.begin() as db:
        user=db.execute(select(users).where(users.c.email==email).with_for_update()).mappings().first()
        if not user:
            raise HTTPException(403)
        if not demo:
            if user.subject and token["sub"]!=user.subject:
                raise HTTPException(403)
            db.execute(users.update().where(users.c.email==email).values(subject=token["sub"],
                       name=token.get("name") or user.name))
        key=secrets.token_urlsafe(32)
        db.execute(sessions.delete().where(sessions.c.expires<=time.time()))
        db.execute(sessions.insert().values(token=hashlib.sha256(key.encode()).hexdigest(),
                   email=email, expires=time.time()+43200))
        res.set_cookie("crm",key,httponly=True,secure=not demo,samesite="lax",max_age=43200)

@app.post("/api/logout")
def logout(req:Request,res:Response):
    with engine.begin() as db:
        db.execute(sessions.delete().where(sessions.c.token==digest(req)))
    res.delete_cookie("crm")

Text = Annotated[str, Field(min_length=1,max_length=240)]
Email = Annotated[str, Field(pattern=r"^[^\s@]+@[^\s@]+\.[^\s@]+$",max_length=254)]

class Form(BaseModel):
    model_config=ConfigDict(str_strip_whitespace=True)

# Job titles describe the team. Only the account role and memberships grant access.
Position = Literal["ceo", "seo", "account_manager", "copywriter"]

class Access(Form):
    email:Email
    name:Text
    role:Literal["client","staff"]
    position: Position | None = None
    client:int|None=None
    domains:list[int]=Field(default_factory=list)
    companies:list[str]=Field(default_factory=list)

class Employee(Form):
    email: Email
    position: Position | None
    companies: list[str] | None = None

class Assignment(Form):
    email:Email
    companies:list[str]

def set_companies(db, email, selected):
    if not selected or not set(selected).issubset(companies):
        raise HTTPException(422)
    tracking.stop_for_user(db, email, selected)
    db.execute(clients.update().where(clients.c.manager == email,
               clients.c.company.not_in(selected)).values(manager=None))
    db.execute(clients.update().where(clients.c.specialist == email,
               clients.c.company.not_in(selected)).values(specialist=None))
    db.execute(memberships.delete().where(memberships.c.email == email))
    db.execute(memberships.insert(), [dict(email=email, company=c) for c in set(selected)])

@app.put("/api/users/companies")
def update_companies(data:Assignment, user=Depends(administrator)):
    with engine.begin() as db:
        email = data.email.lower()
        if db.scalar(select(users.c.role).where(users.c.email == email).with_for_update()) != "staff":
            raise HTTPException(422)
        set_companies(db, email, data.companies)

@app.put("/api/users/employee")
def update_employee(data: Employee, user=Depends(administrator)):
    email = data.email.lower()
    with engine.begin() as db:
        role = db.scalar(select(users.c.role).where(users.c.email == email).with_for_update())
        if role not in ("staff", "admin"):
            raise HTTPException(422)
        if data.companies is not None:
            if role != "staff":
                raise HTTPException(422)
            set_companies(db, email, data.companies)
        db.execute(users.update().where(users.c.email == email).values(position=data.position))

class Domains(Form):
    email: Email
    domains: list[int] = Field(min_length=1)

def set_domains(db, email, ids):
    ids = list(dict.fromkeys(ids))
    if not ids or set(ids) != set(db.scalars(select(clients.c.id).where(clients.c.id.in_(ids)))):
        raise HTTPException(422)
    if not db.execute(users.update().where(users.c.email == email, users.c.role == "client")
                      .values(client=ids[0])).rowcount:
        raise HTTPException(422)
    db.execute(domains.delete().where(domains.c.email == email))
    db.execute(domains.insert(), [dict(email=email, client=cid) for cid in ids])

@app.put("/api/users/domains")
def update_domains(data:Domains, user=Depends(administrator)):
    with engine.begin() as db:
        set_domains(db, data.email.lower(), data.domains)

def domain_ids(user):
    return select(domains.c.client).where(domains.c.email == user.email)

@app.post("/api/users")
def allow(data:Access, user=Depends(administrator)):
    with engine.begin() as db:
        data.email=data.email.lower()
        if data.role == "client" and data.position is not None:
            raise HTTPException(422)
        db.execute(users.insert().values(email=data.email, name=data.name, role=data.role,
                                        position=data.position))
        if data.role == "client":
            set_domains(db, data.email, data.domains or ([data.client] if data.client else []))
        if data.role == "staff":
            set_companies(db, data.email, data.companies)

@app.delete("/api/users")
def revoke(email:str, user=Depends(administrator)):
    if email==user.email:
        raise HTTPException(403)
    with engine.begin() as db:
        tracking.stop_for_user(db,email)
        db.execute(memberships.delete().where(memberships.c.email==email))
        db.execute(sessions.delete().where(sessions.c.email==email))
        db.execute(overview.reads.delete().where(overview.reads.c.email==email))
        db.execute(overview.goals.delete().where(overview.goals.c.email==email))
        db.execute(tasks.update().where(tasks.c.owner==email).values(owner=user.email))
        db.execute(clients.update().where(clients.c.manager==email).values(manager=None))
        db.execute(clients.update().where(clients.c.specialist==email).values(specialist=None))
        db.execute(domains.delete().where(domains.c.email==email))
        db.execute(users.delete().where(users.c.email==email))

def check(db,user,cid):
    if user.role=="client" and not db.scalar(domain_ids(user).where(domains.c.client==cid)):
        raise HTTPException(403)
    row=db.execute(select(clients).where(clients.c.id==cid)).mappings().first()
    if not row:
        raise HTTPException(404)
    if user.role == "staff" and row.company not in assigned(db,user):
        raise HTTPException(403)
    return row

def check_task(db,user,item):
    cid = db.scalar(select(tasks.c.client).where(tasks.c.id == item).with_for_update())
    if cid is None:
        raise HTTPException(404)
    return check(db,user,cid)

# An empty value means that nobody has assessed the client yet.
Billing = Literal["", "ok", "late", "paused", "collection"]

class Client(Form):
    id:int|None=None
    name:Text
    domain:str=Field("",max_length=240)
    company:Text
    contact:str=Field("",max_length=240)
    email:Email|Literal[""]=""
    lang:Literal["pl","en","es","de","ro"]
    gsc:str=Field("",max_length=300)
    ga:str=Field("",pattern="^[0-9]{0,20}$")
    manager:Email|None=None
    specialist:Email|None=None
    cms:str=Field("",max_length=100)
    technologies:str=Field("",max_length=1000)
    billing:Billing=""
    onboarding:date|None=None

def eligible(db, company, email):
    person = db.execute(select(users).where(users.c.email == email)).mappings().first()
    return company in assigned(db, person)

def save(db,table,data,exclude=frozenset()):
    fields=data.model_dump(exclude={"id"} | exclude)
    if data.id is None:
        return db.execute(table.insert().values(**fields)).inserted_primary_key[0]
    if not db.execute(table.update().where(table.c.id==data.id).values(**fields)).rowcount:
        raise HTTPException(404)
    return data.id

@app.post("/api/clients")
def client(data:Client,user=Depends(staff)):
    if data.company not in companies:
        raise HTTPException(422)
    # Domains are unique, so clients without a website store NULL.
    data.domain=data.domain.lower().rstrip("/") or None
    with engine.begin() as db:
        if data.company not in assigned(db,user):
            raise HTTPException(403)
        old=check(db,user,data.id) if data.id is not None else {"gsc":"","ga":""}
        if old["gsc"]!=data.gsc or old["ga"]!=data.ga:
            if user.role!="admin":
                raise HTTPException(403)
            db.execute(daily.delete().where(daily.c.client==data.id))
            db.execute(connectors.summaries.delete().where(connectors.summaries.c.client==data.id))
            db.execute(overview.signals.delete().where(overview.signals.c.client==data.id,
                       overview.signals.c.source=="sync"))
        if data.id is not None and old.company != data.company:
            tracking.stop_for_client(db, data.id)
        if data.id is None:
            if "manager" not in data.model_fields_set:
                data.manager = user.email
        else:
            for key in ("manager", "specialist", "cms", "technologies", "billing"):
                if key not in data.model_fields_set:
                    setattr(data, key, old[key])
        if any(email and not eligible(db, data.company, email) for email in (data.manager, data.specialist)):
            raise HTTPException(422)
        cid = save(db,clients,data,{"onboarding"})
        if data.onboarding:
            task_plans.onboard(db, cid, data.manager or user.email, data.onboarding)
        return cid

@app.post("/api/sync/{cid}")
def sync(cid:int,user=Depends(administrator)):
    if demo:
        raise HTTPException(403)
    sync_project(cid)

def sync_project(cid: int, days: int = 180):
    with engine.connect() as db:
        row = db.execute(select(clients).where(clients.c.id == cid)).mappings().first()
    if not row:
        raise HTTPException(404)
    if not (row.gsc or row.ga):
        raise HTTPException(422)
    try:
        data=fetch(row,date.today()-timedelta(days=days),date.today()-timedelta(days=1))
    except Exception:
        logging.exception("Google sync failed for client %s",cid)
        with engine.begin() as db:
            overview.set_signal(db, cid, "sync", "import", "sync", "critical")
        raise HTTPException(502)
    health = (0,0)
    if row.gsc:
        try:
            health = sitemap_health(row.gsc)
        except Exception:
            logging.warning("Sitemap check failed for client %s",cid)
            health = None
    with engine.begin() as db:
        current=db.execute(select(clients).where(clients.c.id==cid).with_for_update()).mappings().one()
        if (row.gsc,row.ga)!=(current.gsc,current.ga):
            raise HTTPException(409)
        db.execute(daily.delete().where(daily.c.client==cid,daily.c.day>=data[0]["day"],
                                       daily.c.day<=data[-1]["day"]))
        db.execute(daily.insert(), data)
        overview.set_signal(db, cid, "sync", "import")
        overview.set_signal(db, cid, "sync", "sitemap")
        if health is None:
            overview.set_signal(db, cid, "sync", "sitemap", "unavailable", "warning")
        elif any(health):
            overview.set_signal(db, cid, "sync", "sitemap", f"{health[0]} / {health[1]}",
                                "critical" if health[0] else "warning")
    connectors.monthly(cid)

class Task(Form):
    id:int|None=None
    client:int
    title:Text
    body:str=Field("",max_length=50000)
    # The first four IDs predate the seven-column workflow.
    status:int=Field(ge=0,le=6)
    due:date
    owner:Email|None=None
    plan:task_plans.Plan|None=None

@app.get("/api/tasks/{item}/plan")
def task_plan(item:int,user=Depends(staff)):
    with engine.connect() as db:
        check_task(db,user,item)
        p = task_plans.c
        row = db.execute(select(p.checks, p.category, p.revision).where(p.task==item)).mappings().first()
        if not row:
            raise HTTPException(404)
        return dict(row)

@app.post("/api/task-batch")
def task_batch(data:task_plans.Batch,user=Depends(staff)):
    with engine.begin() as db:
        project = check(db,user,data.client)
        data.owner = data.owner or project.manager or user.email
        if not eligible(db, project.company, data.owner):
            raise HTTPException(422)
        return task_plans.create_batch(db, data)

@app.post("/api/tasks")
def task(data:Task,user=Depends(staff)):
    with engine.begin() as db:
        if data.id is not None:
            check_task(db,user,data.id)
        project = check(db,user,data.client)
        if data.id is not None and not data.owner:
            data.owner = db.scalar(select(tasks.c.owner).where(
                tasks.c.id == data.id, tasks.c.client == data.client))
        data.owner = data.owner or project.manager or user.email
        if not eligible(db, project.company, data.owner):
            # Keep historical assignments editable without granting access to the former owner.
            unchanged = data.id is not None and db.scalar(select(tasks.c.id).where(
                tasks.c.id == data.id, tasks.c.client == data.client, tasks.c.owner == data.owner))
            if not unchanged:
                raise HTTPException(422)
        if data.id is not None:
            current = db.execute(select(tasks.c.status, tasks.c.client).where(tasks.c.id==data.id)).one()
            if current.client != data.client or (current.status != data.status and data.status in (3,6)):
                tracking.stop_for_task(db, data.id)
        key = save(db,tasks,data,{"plan"})
        if data.plan is not None:
            task_plans.store(db,key,data.plan)
        return key

class Page(Form):
    id:int|None=None
    title:Text
    folder:Text
    body:str=Field("",max_length=100000)
    kind:Literal["doc","template"]

@app.post("/api/pages")
def page(data:Page,user=Depends(staff)):
    with engine.begin() as db:
        return save(db,pages,data)

app.include_router(offers.router(staff, assigned))

@app.delete("/api/{kind}/{item}")
def remove(kind:Literal["tasks","pages"],item:int,user=Depends(staff)):
    table=tasks if kind=="tasks" else pages
    with engine.begin() as db:
        if kind == "tasks":
            check_task(db,user,item)
            db.execute(tracking.entries.delete().where(tracking.entries.c.task==item))
            db.execute(task_plans.plans.delete().where(task_plans.c.task==item))
        db.execute(table.delete().where(table.c.id==item))

class Comment(Form):
    client:int
    body:str=Field(min_length=1,max_length=5000)
    channel: Literal["client","team"]="client"

def chat_channel(user, project, channel):
    if channel == "client":
        return channel
    if user.role == "client":
        raise HTTPException(403)
    # A reassignment to another company must not move its private correspondence.
    return "team:" + project.company

@app.post("/api/comments")
def comment(data:Comment,user=Depends(require)):
    with engine.begin() as db:
        project = check(db,user,data.client)
        channel = chat_channel(user, project, data.channel)
        db.execute(comments.insert().values(client=data.client, body=data.body, channel=channel, author=user.name,
                   sender=user.email,created=time.time()))

@app.get("/api/workspace")
def workspace(user=Depends(require)):
    external=user.role=="client"
    with engine.connect() as db:
        def rows(query):
            return [dict(row) for row in db.execute(query).mappings()]
        if external:
            c = clients.c
            accounts = rows(select(c.id, c.domain, c.company, c.name).where(
                c.id.in_(domain_ids(user))).order_by(c.id))
            for account in accounts:
                account["domain"] = account["domain"] or ""
            return dict(clients=accounts,tasks=[],users=[],companies=[],pages=[])
        projects=select(clients).order_by(clients.c.id)
        work=task_plans.workspace_query().order_by(tasks.c.due,tasks.c.id)
        allowed = assigned(db,user)
        if user.role == "staff":
            projects=projects.where(clients.c.company.in_(allowed))
            work=work.where(tasks.c.client.in_(select(clients.c.id).where(clients.c.company.in_(allowed))))
        members=select(users.c.name,users.c.email,users.c.role,users.c.position,users.c.client)
        if user.role!="admin":
            members=members.where(users.c.role!="client")
        people=rows(members)
        mapping = {}
        for email, firm in db.execute(select(memberships).where(memberships.c.company.in_(allowed))):
            mapping.setdefault(email, []).append(firm)
        sites = {}
        if user.role == "admin":
            for email, cid in db.execute(select(domains).order_by(domains.c.client)):
                sites.setdefault(email, []).append(cid)
        for person in people:
            person["companies"] = allowed if person["role"] == "admin" else mapping.get(person["email"], [])
            if person["role"] == "client":
                person["domains"] = sites.get(person["email"], [])
        if user.role == "staff":
            people = [person for person in people if person["companies"]]
        items=rows(work)
        accounts=rows(projects)
        for account in accounts:
            for key in ("domain", "cms", "technologies", "billing"):
                account[key] = account[key] or ""
        return dict(clients=accounts,tasks=items,users=people,companies=allowed,
                    pages=rows(select(pages).order_by(pages.c.id)))

@app.get("/api/comments/{cid}")
def thread(cid:int,after:int=0,channel:Literal["client","team"]="client",user=Depends(require)):
    with engine.connect() as db:
        project = check(db,user,cid)
        scope = chat_channel(user, project, channel)
        c = comments.c
        query = select(c.id,c.client,c.author,c.body,c.created,
                       (c.sender == user.email).label("mine")).where(
            c.client==cid,c.id>after,func.coalesce(c.channel,"client")==scope).order_by(c.id.desc())
        return [dict(r) for r in db.execute(query).mappings()]

@app.get("/api/report")
def report(days:int=30,cid:int|None=None,company:str="",user=Depends(require)):
    if days not in (7,30,90):
        raise HTTPException(422)
    if user.role=="client":
        cid=user.client if cid is None else cid
        if not cid:
            raise HTTPException(403)
        company=""
    today=date.today()
    start=today-timedelta(days=days*2)
    d=daily.c
    filters=[d.day>=start,d.day<today]
    if cid:
        filters.append(d.client==cid)
    if company:
        filters.append(d.client.in_(select(clients.c.id).where(clients.c.company==company)))
    with engine.connect() as db:
        if user.role == "staff":
            filters.append(d.client.in_(select(clients.c.id).where(clients.c.company.in_(assigned(db,user)))))
        def aggregate(column,extra):
            q=select(column,func.sum(d.clicks).label("clicks"),func.sum(d.impressions).label("impressions"),
                     func.sum(d.position*d.impressions).label("weighted"),func.sum(d.sessions).label("sessions"),
                     func.sum(d.events).label("events")).where(*filters,extra).group_by(column).order_by(column)
            return [dict(r) for r in db.execute(q).mappings()]
        available = {"gsc": True, "ga": True}
        if cid is not None and (not demo or user.role=="client"):
            account = check(db, user, cid)
            if not demo:
                available = {"gsc": bool(account.gsc), "ga": bool(account.ga)}
        return dict(start=start,series=aggregate(d.day,True),sources=available,
                    totals=aggregate(d.client,d.day>=today-timedelta(days=days)))

app.include_router(portal.router(require, staff, check))
app.include_router(project_router(require, staff, check))
app.include_router(seo_router(staff, assigned, check))
app.include_router(tracking.router(staff, assigned, check_task))
app.include_router(overview.router(staff, assigned, check, chat_channel))
app.include_router(connectors.router(staff,administrator,check))

if Path("dist/index.html").exists():
    app.mount("/",StaticFiles(directory="dist",html=True))
