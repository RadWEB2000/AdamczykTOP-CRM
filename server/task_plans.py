"""Task grouping and checklists. Keep full checklist text out of workspace responses."""
from datetime import date
from typing import Literal

from fastapi import HTTPException
from pydantic import Field
from sqlalchemy import Column, ForeignKey, Integer, JSON, String, Table, func, select

from . import db
from .projects import Form

plans = Table("task_plans", db.meta,
    Column("task", Integer, ForeignKey("tasks.id"), primary_key=True),
    Column("category", String, nullable=False),
    Column("checks", JSON, nullable=False),
    Column("done", Integer, nullable=False),
    Column("total", Integer, nullable=False),
    Column("revision", Integer, nullable=False))
c = plans.c
Category = Literal["start", "cycle", "ongoing", "extra"]

ONBOARDING = {
    "Organizacja i rozpoczęcie współpracy": [
        "Zapoznanie się z briefem handlowym", "Weryfikacja zakresu umowy",
        "Weryfikacja budżetów SEO", "Weryfikacja dostępów do CMS",
        "Weryfikacja dostępów do hostingu / FTP", "Utworzenie folderu klienta w Google Drive",
        "Utworzenie plików klienta", "Konfiguracja projektu w ClickUp",
        "Weryfikacja historii działań SEO"],
    "Konfiguracja narzędzi Google": [
        "Google Search Console", "Google Analytics 4", "Google Tag Manager",
        "Google Moja Firma", "Google Ads", "Looker Studio"],
    "Konfiguracja pozostałych narzędzi": [
        "Web Archive", "Bing Webmaster Tools", "Senuto", "Ahrefs", "Crawler", "ChatGPT",
        "Claude", "Brand24", "WhitePress", "WebPozycja", "LinkHouse"],
    "Audyty i analizy": [
        "Audyt techniczny SEO", "Audyt widoczności", "Analiza słów kluczowych",
        "Analiza konkurencji", "Analiza contentu", "Audyt UI/UX", "Audyt profilu linkowego",
        "Analiza wizytówki Google", "Analiza GEO/AEO", "Analiza indeksacji",
        "Audyt linkowania wewnętrznego", "Audyt Core Web Vitals", "Audyt danych strukturalnych",
        "Audyt wersji mobilnej"],
}


class Check(Form):
    label: str = Field(min_length=1, max_length=240)
    done: bool = False
    status: Literal["planned", "active", "waiting", "blocked", "impossible"] = "planned"
    date: str = Field("", pattern=r"^$|^[0-9]{4}-[0-9]{2}-[0-9]{2}$")
    link: str = Field("", max_length=2083, pattern=r"^$|^https?://")
    comment: str = Field("", max_length=5000)


class Plan(Form):
    category: Category
    checks: list[Check] = Field(default_factory=list, max_length=100)
    revision: int = Field(default=0, ge=0)


class Preset(Form):
    title: str = Field(min_length=1, max_length=240)
    checks: list[Check] = Field(default_factory=list, max_length=100)


class Batch(Form):
    client: int
    category: Category
    owner: str | None = Field(None, min_length=1, max_length=254)
    due: date
    items: list[Preset] = Field(min_length=1, max_length=30)


def workspace_query():
    return (select(db.tasks, func.coalesce(c.category, "ongoing").label("category"),
                   func.coalesce(c.done, 0).label("doneChecks"),
                   func.coalesce(c.total, 0).label("totalChecks"),
                   func.coalesce(c.revision, 0).label("planRevision"))
            .select_from(db.tasks.outerjoin(plans)))


def create_batch(conn, batch):
    keys = []
    for item in batch.items:
        key = conn.execute(db.tasks.insert().values(client=batch.client, title=item.title, body="",
            owner=batch.owner, status=0, due=batch.due)).inserted_primary_key[0]
        store(conn, key, Plan(category=batch.category, checks=item.checks))
        keys.append(key)
    return keys


def onboard(conn, client, owner, due):
    existing = set(conn.scalars(select(db.tasks.c.title).join(plans).where(
        db.tasks.c.client == client, c.category == "start")))
    items = [Preset(title=title, checks=[Check(label=name) for name in names])
             for title, names in ONBOARDING.items() if title not in existing]
    if items:
        create_batch(conn, Batch(client=client, category="start", owner=owner, due=due, items=items))


def store(conn, task, plan):
    values = dict(category=plan.category, revision=plan.revision+1)
    # A category-only edit must preserve the checklist. An explicit [] clears it.
    if plan.revision == 0 or "checks" in plan.model_fields_set:
        values.update(checks=[item.model_dump() for item in plan.checks],
                      done=sum(item.done for item in plan.checks), total=len(plan.checks))
    if plan.revision == 0:
        conn.execute(plans.insert().values(task=task, **values))
    elif not conn.execute(plans.update().where(
            c.task == task, c.revision == plan.revision).values(**values)).rowcount:
        raise HTTPException(409)
