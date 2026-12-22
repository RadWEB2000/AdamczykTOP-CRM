"""Keep stored stage IDs stable when several SEO stages are combined."""
from sqlalchemy import case

# Content: idea and brief -> planned, commissioned -> writing,
# awaiting publication -> written, needs update -> needs changes.
CONTENT_ALIASES = {5: 0, 8: 0, 6: 1, 7: 2, 10: 11}
# Links: writing and ordered -> in progress, written -> awaiting publication,
# removed -> lost.
LINK_ALIASES = {4: 1, 6: 1, 7: 8, 10: 3}


def stage_id(value, aliases):
    return aliases.get(value, value)


def stage_column(column, aliases):
    # Apply before counting and paging. Existing records are left intact.
    return case(aliases, value=column, else_=column).label("status")
