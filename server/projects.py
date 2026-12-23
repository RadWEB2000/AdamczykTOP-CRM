"""Client-scoped content, page optimization and tool shortcuts."""
import re
import time
from datetime import date, timedelta
from typing import Annotated, Literal
from urllib.parse import quote

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field, HttpUrl, ValidationError
from sqlalchemy import (Column, Date, Float, ForeignKey, Integer, JSON, String,
                        Table, UniqueConstraint, func, or_, select)

from . import db
from .seo_stages import CONTENT_ALIASES, stage_column, stage_id

content = Table("content", db.meta,
    Column("id", Integer, primary_key=True),
    Column("client", Integer, ForeignKey("clients.id"), index=True),
    Column("title", String), Column("keyword", String), Column("deadline", Date),
    Column("status", Integer), Column("target", String), Column("document", String),
    Column("body", String), Column("brief", JSON), Column("decision", JSON(none_as_null=True)), Column("revision", Integer, nullable=False, default=1))

urls = Table("project_urls", db.meta,
    Column("id", Integer, primary_key=True),
    Column("client", Integer, ForeignKey("clients.id"), index=True),
    Column("url", String), Column("items", JSON), Column("optimization", JSON),
    Column("revision", Integer, nullable=False, default=1),
    UniqueConstraint("client", "url"))

measurements = Table("measurements", db.meta,
    Column("id", Integer, primary_key=True),
    Column("client", Integer, ForeignKey("clients.id"), nullable=False),
    Column("day", Date, nullable=False), Column("metrics", JSON, nullable=False),
    Column("revision", Integer, nullable=False, default=1),
    UniqueConstraint("client", "day"), sqlite_autoincrement=True)

notes = Table("url_comments", db.meta,
    Column("id", Integer, primary_key=True),
    Column("page", Integer, ForeignKey("project_urls.id"), index=True),
    Column("author", String), Column("body", String), Column("created", Float))

shortcuts = Table("shortcuts", db.meta,
    Column("client", Integer, ForeignKey("clients.id"), primary_key=True),
    Column("tool", String, primary_key=True), Column("url", String))

reports = Table("seo_reports", db.meta,
    Column("id", Integer, primary_key=True),
    Column("client", Integer, ForeignKey("clients.id"), nullable=False),
    Column("month", String(7), nullable=False),
    Column("url", String, nullable=False),
    Column("revision", Integer, nullable=False, default=1),
    UniqueConstraint("client", "month"), sqlite_autoincrement=True)


def demo_reports(conn, cid):
    # Only complete calendar months, using this project's demo metrics.
    d = db.daily.c
    end = date.today().replace(day=1)
    result = []
    for _ in range(3):
        start = (end - timedelta(days=1)).replace(day=1)
        stmt = select(func.count().label("days"), func.sum(d.clicks).label("clicks"),
                      func.sum(d.impressions).label("impressions"),
                      func.sum(d.sessions).label("sessions"), func.sum(d.events).label("events")
                      ).where(d.client == cid, d.day >= start, d.day < end)
        data = conn.execute(stmt).mappings().one()
        if data.days == (end - start).days:
            result.append(dict(month=start.isoformat()[:7], sample=dict(data)))
        end = start
    return result


TOOLS = {
    "senuto": ("Senuto", "https://app.senuto.com/", "senuto.com"),
    "ahrefs": ("Ahrefs", "https://app.ahrefs.com/", "ahrefs.com"),
    "semrush": ("Semrush", "https://www.semrush.com/", "semrush.com"),
    "drive": ("Google Drive", "https://drive.google.com/", "google.com"),
    "gsc": ("Google Search Console", "https://search.google.com/search-console", "google.com"),
    "ga": ("Google Analytics", "https://analytics.google.com/", "google.com"),
    "gtm": ("Google Tag Manager", "https://tagmanager.google.com/", "google.com"),
    "bing": ("Bing Webmaster Tools", "https://www.bing.com/webmasters/", "bing.com"),
}

class Form(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

class SEOReport(Form):
    month: str = Field(pattern=r"^[1-9][0-9]{3}-(0[1-9]|1[0-2])$")
    url: str = Field(max_length=8192)
    revision: int = Field(default=1, ge=1)

    def values(self):
        # Store only Google report URLs, never user-supplied iframe markup.
        if not re.fullmatch(
                r"https://(?:lookerstudio|datastudio)\.google\.com/(?:embed/)?reporting/"
                r"[a-zA-Z0-9_-]+(?:/page/[a-zA-Z0-9_-]+)?/?(?:\?[^\s#<>\"]*)?", self.url):
            raise HTTPException(422)
        url = re.sub(r"^(https://[^/]+)/reporting/", r"\1/embed/reporting/", self.url)
        return dict(month=self.month, url=url)


Metric = Literal[
    "clicks", "impressions", "ctr", "position", "excluded", "indexed",
    "authority", "traffic", "share", "semKeywords", "semDomains", "semLinks", "mentionsAI", "citationsAI",
    "users", "newUsers", "returning", "engagement", "engagedSessions", "events", "perSession",
    "sen3", "sen10", "sen50", "ah3", "ah10", "ah20", "ah50", "ahBeyond", "dr", "ahKeywords",
    "ahLinks", "ahDomains", "ai", "overviews", "chatgpt", "gemini", "mentions", "reach"]

class Measurement(Form):
    day: date
    metrics: dict[Metric, Annotated[float, Field(ge=0, allow_inf_nan=False)]] = Field(min_length=1)
    revision: int = Field(default=1, ge=1)

Period = Annotated[str, Field(pattern=r"^$|^[1-9][0-9]{3}-(0[1-9]|1[0-2])$")]
Detail = Annotated[str, Field(max_length=10000)]

class Brief(Form):
    period: Period = ""
    kind: Detail = ""
    length: Detail = ""
    secondary: Detail = ""
    headings: Detail = ""
    internal: Detail = ""
    image: Detail = ""
    metaTitle: Detail = ""
    metaDescription: Detail = ""
    comment: Detail = ""

class Article(Form):
    title: str = Field(min_length=1, max_length=300)
    keyword: str = Field("", max_length=300)
    deadline: date | None = None
    status: int = Field(ge=0, le=11)
    brief: Brief | None = None
    target: str = ""
    document: str = ""
    body: str = Field("", max_length=200000)
    revision: int = 1

class Item(Form):
    label: str = Field(min_length=1, max_length=180)
    current: Detail = ""
    detail: str = Field("", max_length=10000)
    done: bool = False

class Optimization(Form):
    period: Period = ""
    status: int = Field(0, ge=0, le=8)
    rewrite: bool = False
    redirect: Detail = ""
    instruction: Detail = ""

class Page(Form):
    url: str
    optimization: Optimization | None = None
    items: list[Item] = Field(max_length=100)
    revision: int

class Batch(Form):
    urls: list[str] = Field(min_length=1, max_length=500)

class Note(Form):
    body: str = Field(min_length=1, max_length=5000)

def normalize(value, domain=None):
    if domain and value.startswith("/") and not value.startswith("//"):
        value = "https://" + domain + value
    if domain and "://" not in value:
        value = "https://" + value
    try:
        url = HttpUrl(value)
    except ValidationError:
        raise HTTPException(422)
    if url.username or url.password or not url.host:
        raise HTTPException(422)
    if domain:
        root = domain.lower().removeprefix("www.")
        if url.host != root and not url.host.endswith("." + root):
            raise HTTPException(422)
        return str(url).split("#", 1)[0]
    return str(url)

def lookup(conn, table, cid, item, lock=False):
    stmt = select(table).where(table.c.client == cid, table.c.id == item)
    if lock:
        stmt = stmt.with_for_update()
    row = conn.execute(stmt).mappings().first()
    if not row:
        raise HTTPException(404)
    return row

def update(conn, table, cid, item, data):
    revision = data.pop("revision")
    stmt = table.update().where(table.c.id == item, table.c.client == cid,
                                table.c.revision == revision)
    if not conn.execute(stmt.values(**data, revision=revision+1)).rowcount:
        raise HTTPException(409)
    return revision + 1

def shared_content():
    c = content.c
    return or_(c.status.in_([3,4]), c.decision.is_not(None))

def router(require, staff, check):
    routes = APIRouter(prefix="/api/projects/{cid}")

    @routes.get("/analytics")
    def analytics(cid: int, user=Depends(staff)):
        with db.engine.connect() as conn:
            check(conn, user, cid)
            return [dict(row) for row in conn.execute(select(measurements).where(
                measurements.c.client == cid).order_by(measurements.c.day.desc())).mappings()]

    @routes.post("/analytics")
    @routes.put("/analytics/{item}")
    def measure(cid: int, data: Measurement, item: int | None = None, user=Depends(staff)):
        with db.engine.begin() as conn:
            check(conn, user, cid)
            if item is not None:
                return update(conn, measurements, cid, item, data.model_dump())
            return conn.execute(measurements.insert().values(
                client=cid, **data.model_dump(exclude={"revision"}))).inserted_primary_key[0]

    @routes.delete("/analytics/{item}")
    def delete_measure(cid: int, item: int, revision: int, user=Depends(staff)):
        with db.engine.begin() as conn:
            check(conn, user, cid)
            c = measurements.c
            if not conn.execute(measurements.delete().where(
                    c.client == cid, c.id == item, c.revision == revision)).rowcount:
                raise HTTPException(409)

    @routes.get("/reports")
    def list_reports(cid: int, user=Depends(require)):
        with db.engine.connect() as conn:
            check(conn, user, cid)
            rows = conn.execute(select(reports).where(
                reports.c.client == cid).order_by(reports.c.month.desc())).mappings().all()
            if not rows and db.demo:
                return demo_reports(conn, cid)
            return [dict(row) for row in rows]

    @routes.post("/reports")
    def add_report(cid: int, data: SEOReport, user=Depends(staff)):
        with db.engine.begin() as conn:
            check(conn, user, cid)
            return conn.execute(reports.insert().values(
                client=cid, **data.values())).inserted_primary_key[0]

    @routes.put("/reports/{item}")
    def edit_report(cid: int, item: int, data: SEOReport, user=Depends(staff)):
        with db.engine.begin() as conn:
            check(conn, user, cid)
            return update(conn, reports, cid, item, dict(**data.values(), revision=data.revision))

    @routes.delete("/reports/{item}")
    def remove_report(cid: int, item: int, revision: int, user=Depends(staff)):
        with db.engine.begin() as conn:
            check(conn, user, cid)
            if not conn.execute(reports.delete().where(
                    reports.c.client == cid, reports.c.id == item,
                    reports.c.revision == revision)).rowcount:
                raise HTTPException(409)

    @routes.get("/links")
    def links(cid: int, user=Depends(staff)):
        with db.engine.connect() as conn:
            project = check(conn, user, cid)
            overrides = dict(conn.execute(select(shortcuts.c.tool, shortcuts.c.url)
                                         .where(shortcuts.c.client == cid)).all())
            result = []
            for key, (name, default, _) in TOOLS.items():
                if key == "gsc" and project.gsc:
                    default += "?resource_id=" + quote(project.gsc, safe="")
                if key == "ga" and project.ga:
                    default += "analytics/web/#/p" + project.ga + "/reports/intelligenthome"
                result.append(dict(key=key, name=name, default=default, url=overrides.get(key, "")))
            return result

    @routes.put("/links")
    def edit_links(cid: int, data: dict[str, str], user=Depends(staff)):
        with db.engine.begin() as conn:
            check(conn, user, cid)
            for key, value in data.items():
                if key not in TOOLS:
                    raise HTTPException(422)
                conn.execute(shortcuts.delete().where(shortcuts.c.client == cid, shortcuts.c.tool == key))
                if value.strip():
                    address = normalize(value.strip())
                    host = HttpUrl(address).host
                    root = TOOLS[key][2]
                    if not address.startswith("https://") or not (host == root or host.endswith("." + root)):
                        raise HTTPException(422)
                    conn.execute(shortcuts.insert().values(client=cid, tool=key, url=address))

    @routes.get("/list/{kind}")
    def listing(cid: int, kind: Literal["content", "urls"], q: str = Query("", max_length=300),
                page: int = Query(1, ge=1), status: int = Query(-1, ge=-1, le=11),
                period: Period = "", user=Depends(staff)):
        with db.engine.connect() as conn:
            check(conn, user, cid)
            if kind == "content":
                c = content.c
                stage = stage_column(c.status, CONTENT_ALIASES)
                query = select(c.id, c.title, c.decision, stage, c.keyword, c.deadline, c.target, c.revision,
                               c.brief["period"].as_string().label("period"), c.brief["kind"].as_string().label("kind"))
                if status >= 0:
                    query = query.where(stage == stage_id(status, CONTENT_ALIASES))
                if q:
                    query = query.where(or_(*(col.icontains(q, autoescape=True)
                                              for col in (c.title, c.keyword, c.target))))
                order = (c.deadline.asc().nulls_last(), c.id.desc())
            else:
                c = urls.c
                stage = func.coalesce(c.optimization["status"].as_integer(), 0)
                query = select(c.id, c.url, c["items"], c.revision, stage.label("status"),
                               c.optimization["period"].as_string().label("period"))
                if status >= 0:
                    query = query.where(stage == status)
                if q:
                    query = query.where(c.url.icontains(q, autoescape=True))
                order = (c.id.desc(),)
            query = query.where(c.client == cid)
            if period:
                details = c.brief if kind == "content" else c.optimization
                query = query.where(details["period"].as_string() == period)
            total = conn.scalar(select(func.count()).select_from(query.subquery()))
            stmt = query.order_by(*order).limit(25).offset((page-1)*25)
            rows = [dict(r) for r in conn.execute(stmt).mappings()]
            if kind == "urls":
                counts = dict(conn.execute(select(notes.c.page, func.count()).where(
                    notes.c.page.in_([r["id"] for r in rows])).group_by(notes.c.page)).all())
                for row in rows:
                    items = row.pop("items")
                    row.update(done=sum(i["done"] for i in items), total=len(items),
                               comments=counts.get(row["id"], 0))
            return dict(total=total, rows=rows)

    @routes.get("/{kind}/{item}")
    def details(cid: int, kind: Literal["content", "urls"], item: int, user=Depends(require)):
        with db.engine.connect() as conn:
            check(conn, user, cid)
            if user.role == "client":
                if kind != "content":
                    raise HTTPException(403)
                c = content.c
                row = conn.execute(select(c.id, c.title, c.body, c.document, c.target, c.revision,
                    c.status, c.decision).where(c.id == item, c.client == cid, shared_content())).mappings().first()
                if not row:
                    raise HTTPException(404)
                return dict(row)
            table = content if kind == "content" else urls
            result = dict(lookup(conn, table, cid, item))
            if kind == "content":
                result["status"] = stage_id(result["status"], CONTENT_ALIASES)
            if kind == "urls":
                query = select(notes).where(notes.c.page == item).order_by(notes.c.id.desc())
                result["comments"] = [dict(r) for r in conn.execute(query).mappings()]
            return result

    @routes.post("/content")
    @routes.put("/content/{item}")
    def write_content(cid: int, data: Article, item: int | None = None, user=Depends(staff)):
        with db.engine.begin() as conn:
            project = check(conn, user, cid)
            data.status = stage_id(data.status, CONTENT_ALIASES)
            if data.target:
                data.target = normalize(data.target, project.domain)
            if data.document:
                data.document = normalize(data.document)
            if item is not None:
                current = lookup(conn, content, cid, item, lock=True)
                values = data.model_dump(exclude={"brief"} if data.brief is None else set())
                if (data.status not in (current.status, 4) or data.status == 3 or
                        any(values[k] != current[k] for k in ("body", "title", "document", "target"))):
                    values["decision"] = None
                return update(conn, content, cid, item, values)
            return conn.execute(content.insert().values(client=cid, **data.model_dump(
                exclude={"revision"}))).inserted_primary_key[0]

    @routes.post("/urls")
    def add_urls(cid: int, data: Batch, user=Depends(staff)):
        with db.engine.begin() as conn:
            project = check(conn, user, cid)
            addresses = list(dict.fromkeys(normalize(raw.strip(), project.domain) for raw in data.urls))
            existing = set(conn.scalars(select(urls.c.url).where(
                urls.c.client == cid, urls.c.url.in_(addresses))))
            defaults = [Item(label=label).model_dump() for label in ("Meta title", "Meta description")]
            rows = [dict(client=cid, url=value, items=defaults) for value in addresses if value not in existing]
            if rows:
                conn.execute(urls.insert(), rows)
            return dict(added=len(rows), skipped=len(data.urls)-len(rows))

    @routes.put("/urls/{item}")
    def write_page(cid: int, item: int, data: Page, user=Depends(staff)):
        with db.engine.begin() as conn:
            project = check(conn, user, cid)
            data.url = normalize(data.url, project.domain)
            return update(conn, urls, cid, item, data.model_dump(exclude_none=True))

    @routes.post("/urls/{item}/comments")
    def comment(cid: int, item: int, data: Note, user=Depends(staff)):
        with db.engine.begin() as conn:
            check(conn, user, cid)
            lookup(conn, urls, cid, item, lock=True)
            note = dict(page=item, body=data.body, author=user.name, created=time.time())
            result = conn.execute(notes.insert().values(**note))
            return dict(id=result.inserted_primary_key[0], **note)

    @routes.delete("/{kind}/{item}")
    def delete(cid: int, kind: Literal["content", "urls"], item: int, revision: int, user=Depends(staff)):
        table = content if kind == "content" else urls
        with db.engine.begin() as conn:
            check(conn, user, cid)
            current = lookup(conn, table, cid, item, lock=True)
            if current.revision != revision:
                raise HTTPException(409)
            if kind == "urls":
                conn.execute(notes.delete().where(notes.c.page == item))
            conn.execute(table.delete().where(table.c.id == item, table.c.client == cid))

    return routes
