import os
from datetime import timedelta, datetime
from urllib.parse import quote
from google.oauth2.service_account import Credentials
from google.auth.transport.requests import AuthorizedSession


def sitemap_health(site):
    credentials = Credentials.from_service_account_file(os.environ["GOOGLE_APPLICATION_CREDENTIALS"],
        scopes=["https://www.googleapis.com/auth/webmasters.readonly"])
    with AuthorizedSession(credentials) as session:
        response = session.get("https://www.googleapis.com/webmasters/v3/sites/" +
                               quote(site, safe="") + "/sitemaps", timeout=12)
        response.raise_for_status()
        maps = response.json().get("sitemap", [])
        return tuple(sum(int(m.get(key, 0)) for m in maps) for key in ("errors", "warnings"))


def fetch(client, start, end):
    credentials = Credentials.from_service_account_file(os.environ["GOOGLE_APPLICATION_CREDENTIALS"],
        scopes=["https://www.googleapis.com/auth/webmasters.readonly",
                "https://www.googleapis.com/auth/analytics.readonly"])
    interval = {"startDate": start.isoformat(), "endDate": end.isoformat()}
    data = {start+timedelta(days=n): dict(clicks=0, impressions=0, position=0, sessions=0, events=0)
            for n in range((end-start).days+1)}
    with AuthorizedSession(credentials) as session:
        def report(url, body):
            response = session.post(url, json=body, timeout=40)
            response.raise_for_status()
            return response.json().get("rows", [])
        if client["gsc"]:
            site = quote(client["gsc"], safe="")
            rows = report(f"https://www.googleapis.com/webmasters/v3/sites/{site}/searchAnalytics/query",
                          {**interval, "dimensions":["date"]})
            for row in rows:
                day = datetime.strptime(row["keys"][0], "%Y-%m-%d").date()
                data[day].update(clicks=int(row["clicks"]), impressions=int(row["impressions"]),
                                 position=row["position"])
        if client["ga"]:
            rows = report(f"https://analyticsdata.googleapis.com/v1beta/properties/{client['ga']}:runReport",
                          {"dateRanges":[interval], "dimensions":[{"name":"date"}],
                           "metrics":[{"name":"sessions"},{"name":"keyEvents"}]})
            for row in rows:
                day = datetime.strptime(row["dimensionValues"][0]["value"], "%Y%m%d").date()
                sessions, events = [v["value"] for v in row["metricValues"]]
                data[day].update(sessions=int(sessions),events=float(events))
    return [dict(client=client["id"],day=day,**values) for day,values in data.items()]
