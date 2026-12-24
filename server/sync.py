"""Refresh Google data for configured projects, e.g. python -m server.sync."""
import argparse
import logging
from datetime import date

from sqlalchemy import select, func, or_

from .db import engine, init, clients, daily, demo
from .main import sync_project
from .connectors import monthly


def run(full: bool = False) -> int:
    if demo:
        raise SystemExit("Google import disabled in demo mode")
    init()
    query = (
        select(clients.c.id, func.max(daily.c.day))
        .outerjoin(daily)
        .where(or_(clients.c.gsc != "", clients.c.ga != ""))
        .group_by(clients.c.id)
    )
    with engine.connect() as db:
        projects = db.execute(query).all()
    failures = 0
    for cid, last in projects:
        # Re-fetch recent days in case delayed Google data has changed.
        days = 180 if full or last is None else min(180, max(7, (date.today()-last).days+6))
        try:
            sync_project(cid, days)
            monthly(cid)
            logging.info("Updated client %s (%s days)", cid, days)
        except Exception:
            failures += 1
            logging.exception("Could not update client %s", cid)
    return int(bool(failures))


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--full", action="store_true", help="Refresh all 180 days")
    raise SystemExit(run(parser.parse_args().full))
