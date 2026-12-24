"""Staff-only Google utilities. No general HTTP proxy or browser-visible API keys."""
from datetime import date, timedelta
from typing import Literal
import os
import json
import requests
from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy import Table, Column, String, Integer, Date, JSON, select, update, func
from sqlalchemy.exc import IntegrityError
from google.oauth2.service_account import Credentials
from google.auth.transport.requests import AuthorizedSession
from pydantic import Field
from . import db
from .projects import Form, normalize, urls

usage = Table("api_daily_usage", db.meta, Column("day", Date, primary_key=True),
    Column("service", String, primary_key=True), Column("calls", Integer, nullable=False))
records = Table("google_records", db.meta, Column("id", Integer, primary_key=True),
    Column("client", Integer, index=True), Column("kind", String), Column("day",Date), Column("data", JSON))
summaries = Table("monthly_seo",db.meta, Column("client",Integer,primary_key=True),
    Column("month",Date,primary_key=True), Column("data",JSON))

def reserve(service, limit):
    today = date.today()
    match = (usage.c.service == service) & (usage.c.day == today)
    def increment(conn):
        return conn.execute(update(usage).where(match,usage.c.calls < limit)
            .values(calls=usage.c.calls+1)).rowcount
    try:
        with db.engine.begin() as conn:
            if increment(conn):
                return
            if conn.scalar(select(usage.c.calls).where(match)):
                raise HTTPException(429)
            conn.execute(usage.insert().values(day=today,service=service,calls=1))
    except IntegrityError:
        with db.engine.begin() as conn:
            if not increment(conn):
                raise HTTPException(429)

def analytics():
    if db.demo or not os.getenv("GOOGLE_APPLICATION_CREDENTIALS"):
        raise HTTPException(503)
    reserve("analytics",200)
    return AuthorizedSession(Credentials.from_service_account_file(os.environ["GOOGLE_APPLICATION_CREDENTIALS"],
        scopes=["https://www.googleapis.com/auth/analytics.readonly"]))

def report(conn,cid,month):
    previous=(month-timedelta(days=1)).replace(day=1)
    end=(month+timedelta(days=32)).replace(day=1)
    def stats(start,stop):
        d=db.daily.c
        rows=conn.execute(select(db.daily).where(d.client==cid,d.day>=start,d.day<stop)).all()
        total={k:round(sum(getattr(r,k) or 0 for r in rows),2) for k in ("clicks","impressions","sessions","events")}
        imp=total["impressions"]
        return dict(total,days=len(rows),expected=(stop-start).days,
            ctr=round(total["clicks"]*100/imp,2) if imp else None,
            position=round(sum(r.position*r.impressions for r in rows)/imp,2) if imp else None)
    a,b=stats(month,end),stats(previous,month)
    notes=[]
    if a["days"]!=a["expected"] or b["days"]!=b["expected"]:
        notes.append("Niepełne miesiące. Zweryfikuj synchronizację przed porównaniem wyników.")
    else:
        if a["clicks"]<b["clicks"]:
            notes.append("Sprawdź w GSC strony i zapytania z największą utratą kliknięć.")
        if (a["ctr"] or 0)<(b["ctr"] or 0):
            notes.append("Przejrzyj tytuły i opisy stron z malejącym CTR.")
        if a["events"]<b["events"]:
            notes.append("Sprawdź ścieżki konwersji i konfigurację kluczowych zdarzeń GA4.")
        if not notes:
            notes.append("Sprawdź pokrycie danych oraz frazy na pozycjach 4–10 i zaplanuj linkowanie.")
    return dict(current=a,previous=b,notes=notes)

def monthly(cid):
    today=date.today()
    if today.day<5: return
    month=(today.replace(day=1)-timedelta(days=1)).replace(day=1)
    match=(summaries.c.client==cid)&(summaries.c.month==month)
    with db.engine.begin() as conn:
        if conn.scalar(select(summaries.c.client).where(match)): return
        data=report(conn,cid,month)
        if data["current"]["days"]!=data["current"]["expected"]: return
        conn.execute(summaries.insert().values(client=cid,month=month,data=data))
    # No names, URLs, chats, or client documents are sent to the model.
    key=os.getenv("GEMINI_FREE_KEY")
    if db.demo or not key or os.getenv("CRM_UNBILLED_GOOGLE_PROJECT")!="1": return
    try:
        reserve("gemini",20)
        payload="Oceń zmiany SEO miesiąc do miesiąca po polsku, podaj 3 działania. Nie zgaduj przyczyn ani działań konkurencji. Uwzględnij brakujące dni. Dane: "+json.dumps(data)
        res=requests.post("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
            headers={"x-goog-api-key":key},json={"contents":[{"parts":[{"text":payload}]}]},timeout=40,allow_redirects=False)
        res.raise_for_status()
        data["ai"]=res.json()["candidates"][0]["content"]["parts"][0]["text"][:6000]
        with db.engine.begin() as conn:
            conn.execute(summaries.update().where(match).values(data=data))
    except (HTTPException,requests.RequestException,KeyError,IndexError,ValueError,TypeError):
        return

class TestPage(Form):
    url:str=Field(max_length=1000)
    device:Literal["mobile","desktop"]

class Observation(Form):
    url:str=Field(max_length=500)
    note:str=Field(min_length=2,max_length=1000)

def router(staff,admin,check):
    r=APIRouter(prefix="/api/google")
    @r.post("/quota/{service}")
    def quota(service:Literal["calendar","chat","gtm","business","drive"], user=Depends(staff)):
        reserve(service,{"chat":1500,"calendar":500,"gtm":150,"business":150,"drive":100}[service])
        return True

    @r.get("/properties")
    def properties(user=Depends(admin)):
        with analytics() as session:
            res=session.get("https://analyticsadmin.googleapis.com/v1beta/accountSummaries",params={"pageSize":200},timeout=15)
            if not res.ok: raise HTTPException(502)
            return [{"name":p["displayName"],"id":p["property"].split("/")[-1]}
                for a in res.json().get("accountSummaries",[]) for p in a.get("propertySummaries",[])]

    @r.get("/{cid}/measurement")
    def measurement(cid:int,day:date,user=Depends(staff)):
        with db.engine.connect() as conn:
            ga=check(conn,user,cid).ga
        if not ga or not ga.isdigit(): raise HTTPException(422)
        names=["totalUsers","newUsers","userEngagementDuration","engagedSessions","eventCount","sessions","activeUsers"]
        with analytics() as session:
            res=session.post(f"https://analyticsdata.googleapis.com/v1beta/properties/{ga}:runReport",
                json={"dateRanges":[{"startDate":str(day),"endDate":str(day)}],"metrics":[{"name":n} for n in names]},timeout=20)
            if not res.ok: raise HTTPException(502)
            rows=res.json().get("rows")
            if not rows: raise HTTPException(404)
            users,new,duration,engaged,events,sessions,active=[float(v["value"]) for v in rows[0]["metricValues"]]
            return dict(users=users,newUsers=new,engagement=round(duration/active,2) if active else 0,
                        engagedSessions=engaged,events=events,perSession=round(events/sessions,2) if sessions else 0)

    @r.get("/{cid}")
    def history(cid:int,user=Depends(staff)):
        with db.engine.connect() as conn:
            check(conn,user,cid)
            def rows(stmt): return [dict(x) for x in conn.execute(stmt).mappings()]
            return dict(pages=conn.scalars(select(urls.c.url).where(urls.c.client==cid)).all(),
                speed=rows(select(records).where(records.c.client==cid,records.c.kind=="speed").order_by(records.c.id.desc()).limit(100)),
                observations=rows(select(records).where(records.c.client==cid,records.c.kind=="observation").order_by(records.c.id.desc()).limit(100)),
                months=rows(select(summaries).where(summaries.c.client==cid).order_by(summaries.c.month.desc()).limit(24)),
                enabled=bool(not db.demo and os.getenv("GEMINI_FREE_KEY") and os.getenv("CRM_UNBILLED_GOOGLE_PROJECT")=="1"))

    @r.post("/{cid}/observation")
    def observe(cid:int,item:Observation,user=Depends(staff)):
        with db.engine.begin() as conn:
            check(conn,user,cid)
            conn.execute(records.insert().values(client=cid,kind="observation",day=date.today(),
                data=dict(url=normalize(item.url,None),note=item.note)))
        return True

    @r.post("/{cid}/speed")
    def speed(cid:int,item:TestPage,user=Depends(staff)):
        with db.engine.connect() as conn:
            domain=check(conn,user,cid).domain
        url=normalize(item.url,domain)
        if "?" in url or "#" in url or not url.startswith("https://"): raise HTTPException(422)
        reserve("pagespeed",30)
        reserve("psi-"+str(cid),6)
        params={"url":url,"strategy":item.device,"locale":"pl","category":["performance","seo","accessibility","best-practices"]}
        headers={}
        if os.getenv("CRM_UNBILLED_GOOGLE_PROJECT")=="1" and not db.demo and os.getenv("PAGESPEED_FREE_KEY"):
            headers["X-Goog-Api-Key"]=os.environ["PAGESPEED_FREE_KEY"]
        try:
            res=requests.get("https://www.googleapis.com/pagespeedonline/v5/runPagespeed",params=params,headers=headers,timeout=100)
            if res.status_code==429: raise HTTPException(429)
            res.raise_for_status()
            lh=res.json()["lighthouseResult"]
            if lh.get("runtimeError"): raise HTTPException(502)
            data=dict(url=url,device=item.device,scores={k:round(v["score"]*100) for k,v in lh["categories"].items() if v.get("score") is not None},
                metrics={k:lh["audits"].get(k,{}).get("displayValue") for k in ["first-contentful-paint","largest-contentful-paint","cumulative-layout-shift","total-blocking-time","speed-index"]},
                tips=[v["title"] for v in lh["audits"].values() if v.get("score") is not None and v["score"]<0.9 and v.get("scoreDisplayMode")=="binary"][:6])
        except (requests.RequestException,ValueError,KeyError,TypeError):
            raise HTTPException(502)
        with db.engine.begin() as conn:
            if check(conn,user,cid).domain!=domain: raise HTTPException(409)
            conn.execute(records.insert().values(client=cid,kind="speed",day=date.today(),data=data))
        return data
    return r
