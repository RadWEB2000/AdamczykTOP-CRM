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


class Check(Form):
    label: str = Field(min_length=1, max_length=240)
    done: bool = False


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
    owner: str = Field(min_length=1, max_length=254)
    due: date
    items: list[Preset] = Field(min_length=1, max_length=30)


def workspace_query():
    return (select(db.tasks, func.coalesce(c.category, "ongoing").label("category"),
                   func.coalesce(c.done, 0).label("doneChecks"),
                   func.coalesce(c.total, 0).label("totalChecks"),
                   func.coalesce(c.revision, 0).label("planRevision"))
            .select_from(db.tasks.outerjoin(plans)))


def store(conn, task, plan):
    values = dict(category=plan.category, checks=[item.model_dump() for item in plan.checks],
                  done=sum(item.done for item in plan.checks), total=len(plan.checks),
                  revision=plan.revision+1)
    if plan.revision == 0:
        conn.execute(plans.insert().values(task=task, **values))
    elif not conn.execute(plans.update().where(
            c.task == task, c.revision == plan.revision).values(**values)).rowcount:
        raise HTTPException(409)
