import os
import pytest
from sqlalchemy import create_engine
from sqlalchemy.pool import StaticPool
from fastapi.testclient import TestClient
from server import db, main

@pytest.fixture()
def browser(monkeypatch):
    engine = create_engine("sqlite://", poolclass=StaticPool, connect_args={"check_same_thread":False})
    for module in (db, main):
        monkeypatch.setattr(module, "engine", engine)
        monkeypatch.setattr(module, "demo", True)
        monkeypatch.setattr(module, "admin", "radek@example.com")
    with TestClient(main.app, base_url="http://localhost", headers={"X-CRM":"1"}) as client:
        yield client
    engine.dispose()

def login(client, email):
    return client.post("/api/login",json={"credential":email+"@example.com"})

def test_login(browser):
    assert browser.get("/api/workspace").status_code==401
    assert login(browser,"stranger").status_code==403
    assert login(browser,"radek").status_code==200
    assert len(browser.get("/api/workspace").json()["clients"])==12
    browser.post("/api/logout")
    assert browser.get("/api/workspace").status_code==401

def test_scope(browser):
    login(browser,"julia")
    workspace=browser.get("/api/workspace").json()
    assert [row["id"] for row in workspace["clients"]]==[1]
    assert not workspace["users"] and not workspace["pages"]
    assert workspace["tasks"]==[]
    assert [r["client"] for r in browser.get("/api/report").json()["totals"]]==[1]
    assert browser.get("/api/report?cid=2").status_code==403
    assert browser.get("/api/comments/2").status_code==403
    assert browser.delete("/api/tasks/2").status_code==403
    assert browser.post("/api/comments",json={"client":2,"body":"hidden"}).status_code==403
    assert browser.post("/api/comments",json={"client":1,"body":"hello"}).status_code==200
    assert browser.get("/api/comments/1").json()[0]["body"]=="hello"

def test_revoke(browser):
    login(browser,"anna")
    assert browser.delete("/api/users?email=radek@example.com").status_code==403
    token=browser.cookies.get("crm")
    login(browser,"radek")
    assert browser.delete("/api/users?email=anna@example.com").status_code==200
    browser.cookies.clear()
    browser.cookies.set("crm",token)
    assert browser.get("/api/workspace").status_code==401
    assert login(browser,"anna").status_code==403

def test_task(browser):
    login(browser,"anna")
    k = dict(client=1,title="Check",status=1,owner="anna@example.com",due="2026-12-01")
    k["id"]=browser.post("/api/tasks",json=k).json()
    k["status"]=2
    assert browser.post("/api/tasks",json=k).status_code==200
    row=next(t for t in browser.get("/api/workspace").json()["tasks"] if t["id"]==k["id"])
    assert row["status"]==2
    assert browser.delete("/api/tasks/"+str(k["id"])).status_code==200

def test_kanban_stages(browser):
    login(browser,"anna")
    task = dict(client=1,title="Workflow",owner="anna@example.com",due="2026-12-01",status=0)
    task["id"]=browser.post("/api/tasks",json=task).json()
    for status in (0,4,1,2,5,3,6):
        assert browser.post("/api/tasks",json={**task,"status":status}).status_code==200
        saved=next(row for row in browser.get("/api/workspace").json()["tasks"] if row["id"]==task["id"])
        assert saved["status"]==status
    for status in (-1,7):
        assert browser.post("/api/tasks",json={**task,"status":status}).status_code==422
    login(browser,"julia")
    assert browser.get("/api/workspace").json()["tasks"] == []

def test_companies(browser):
    login(browser, "radek")
    member = dict(name="Test", role="staff",email="test@example.com",companies=["3mindset","Baltic Digital"])
    assert browser.post("/api/users",json={**member,"companies":[]}).status_code==422
    assert browser.post("/api/users",json=member).status_code==200
    assert login(browser,"test").status_code==200
    assert browser.get("/api/session").json()["companies"]==member["companies"]
    workspace=browser.get("/api/workspace").json()
    ids={c["id"] for c in workspace["clients"]}
    assert len(ids)==8 and 1 not in ids
    assert {k["client"] for k in workspace["tasks"]}==ids
    assert browser.get("/api/report?cid=1").json()["series"]==[]
    assert {r["client"] for r in browser.get("/api/report").json()["totals"]}==ids
    assert browser.get("/api/comments/1").status_code==403
    assert browser.delete("/api/tasks/1").status_code==403
    project=workspace["clients"][0]
    assert browser.post("/api/clients",json={**project,"company":"Adamczyk.TOP"}).status_code==403
    task=workspace["tasks"][0]
    assert browser.post("/api/tasks",json={**task,"client":1}).status_code==403
    assert browser.post("/api/tasks",json={**task,"id":1}).status_code==403
    change=dict(email=member["email"],companies=["3mindset"])
    assert browser.put("/api/users/companies",json=change).status_code==403
    login(browser,"radek")
    assert browser.put("/api/users/companies",json=change).status_code==200
    assert browser.post("/api/tasks",json={**task,"client":3,"owner":member["email"]}).status_code==422
    assert browser.post("/api/tasks",json={**task,"client":2,"owner":member["email"]}).status_code==200
    login(browser,"test")
    assert len(browser.get("/api/workspace").json()["clients"])==4
    db.init()
    assert browser.get("/api/session").json()["companies"]==["3mindset"]


def test_pages_and_comments(browser):
    login(browser,"radek")
    root="/api/projects/1"
    batch={"urls":["/oferta","https://nordichome.pl/oferta#abc","/kontakt"]}
    assert browser.post(root+"/urls",json=batch).json()=={"added":2,"skipped":1}
    assert browser.post(root+"/urls",json={"urls":["/blog","https://other.example/"]}).status_code==422
    listing=browser.get(root+"/list/urls").json()
    assert listing["total"]==2
    row=listing["rows"][0]
    path="/urls/"+str(row["id"])
    page=browser.get(root+path).json()
    assert page["items"][0]["label"]=="Meta title"
    page["items"][0].update(detail="Kontakt",done=True)
    page["items"].append(dict(label="H1"))
    assert browser.put(root+path,json=page).json()==2
    assert browser.put(root+path,json=page).status_code==409
    assert browser.get("/api/projects/2"+path).status_code==404
    assert browser.get(root+"/list/urls?q=kontakt").json()["rows"][0]["done"]==1
    login(browser,"julia")
    assert browser.put(root+path,json=page).status_code==403
    assert browser.post(root+path+"/comments",json={"body":"Uwagi"}).status_code==403
    assert browser.get(root+path).status_code==403
    assert browser.get(root+"/list/urls").status_code==403
    assert browser.get("/api/projects/2/list/urls").status_code==403
    login(browser,"radek")
    assert browser.delete(root+path+"?revision=2").status_code==200
    assert browser.get(root+path).status_code==404


def test_content_and_links(browser):
    login(browser,"radek")
    root="/api/projects/1"
    article={"title":"Test","status":0,"target":"/poradnik","deadline":"2027-01-03","body":"Treść"}
    key=browser.post(root+"/content",json=article).json()
    path=root+"/content/"+str(key)
    assert browser.get(path).json()["target"]=="https://nordichome.pl/poradnik"
    assert browser.put(path,json={**article,"status":3}).status_code==200
    assert browser.get(root+"/list/content?status=3").json()["total"]==1
    assert browser.get(root+"/list/content?status=0").json()["total"]==0
    assert len(browser.get(root+"/links").json())==8
    for invalid in ("javascript:alert(0)","https://drive.google.com.other.com/"):
        assert browser.put(root+"/links",json={"drive":invalid}).status_code==422
    drive="https://drive.google.com/drive/folders/demo"
    assert browser.put(root+"/links",json={"drive":drive}).status_code==200
    assert browser.get(root+"/links").json()[3]["url"]==drive
    assert not browser.get("/api/projects/2/links").json()[3]["url"]
    browser.put("/api/users/companies",json={"email":"anna@example.com","companies":["3mindset"]})
    login(browser,"anna")
    assert browser.get(root+"/links").status_code==403
    assert browser.get(path).status_code==403
    assert browser.delete(path+"?revision=2").status_code==403
    login(browser,"julia")
    assert browser.get(path).json()["body"]=="Treść"
    assert browser.post(root+"/content",json=article).status_code==403
    assert browser.put(root+"/links",json={"drive":""}).status_code==403

def test_seo_workspace(browser):
    login(browser,"radek")
    article = {"title":"Brief","status":0}
    assert browser.post("/api/projects/1/content", json=article).status_code==200
    assert browser.post("/api/projects/2/content", json=article).status_code==200
    assert browser.get("/api/seo/content?company=3mindset").json()["counts"]=={"0":1}
    link=dict(source="https://publisher.example/blog",target="/oferta",anchor="Test",
              status=1,rel="sponsored",notes="Internal")
    path="/api/seo/backlinks"
    for bad in [{"target":"https://other.example/"},{"source":"https://nordichome.pl/"}]:
        assert browser.post(path+"/1", json={**link,**bad}).status_code==422
    key=browser.post(path+"/1",json=link).json()
    item=f"{path}/1/{key}"
    assert browser.get(item).json()["target"]=="https://nordichome.pl/oferta"
    assert browser.put(item,json={**link,"status":2}).json()==2
    assert browser.get(path+"?status=2&q=publisher").json()["counts"]=={"2":1}
    assert browser.get(path+"?cid=2").json()["rows"]==[]
    assert browser.put("/api/users/companies",json={"email":"anna@example.com",
                                                     "companies":["3mindset"]}).status_code==200
    login(browser,"anna")
    assert browser.get(path).json()["rows"]==[]
    assert browser.get("/api/seo/content").json()["counts"]=={"0":1}
    assert browser.get(item).status_code==403
    assert browser.put(item,json=link).status_code==403
    assert browser.delete(item+"?revision=2").status_code==403
    login(browser,"julia")
    assert browser.get(path).status_code==403
    assert browser.get("/api/seo/content").status_code==403
    assert browser.get(item).status_code==403
    login(browser,"radek")
    assert browser.delete(item+"?revision=1").status_code==409
    assert browser.delete(item+"?revision=2").status_code==200

@pytest.mark.parametrize("kind,stages", [
    ("content", [0, 1, 2, 3, 4, 0, 1, 2, 0, 9, 11, 11]),
    ("backlinks", [0, 1, 2, 3, 1, 5, 1, 8, 8, 9, 3]),
])
def test_legacy_seo_stages(browser, kind, stages):
    from server.projects import content
    from server.seo import backlinks

    login(browser, "radek")
    overview = "/api/seo/" + kind
    articles = kind == "content"
    details = "/api/projects/1/content" if articles else overview + "/1"
    table = content if articles else backlinks
    fields = dict(title="Article") if articles else dict(
        source="https://partner.example/post", target="https://nordichome.pl/",
        rel="follow", anchor="A", budget=3000, cost=1500)
    with db.engine.begin() as conn:
        for old in range(len(stages)):
            conn.execute(table.insert().values(id=old + 1, client=1, status=old, **fields))
    for old, stage in enumerate(stages):
        assert browser.get(f"{details}/{old + 1}").json()["status"] == stage
    counts = {str(s): stages.count(s) for s in set(stages)}
    assert len(counts) == 7
    for stage in set(stages):
        result = browser.get(f"{overview}?status={stage}&company=Adamczyk.TOP").json()
        assert result["counts"] == counts
        assert {r["id"] for r in result["rows"]} == {
            i + 1 for i, mapped in enumerate(stages) if mapped == stage}
        assert all(r["status"] == stage for r in result["rows"])
        if articles:
            plan = browser.get(f"/api/projects/1/list/content?status={stage}").json()
            assert plan["total"] == stages.count(stage)
            assert all(r["status"] == stage for r in plan["rows"])
        else:
            assert result["remaining"] == stages.count(stage) * 1500

def test_task_groups_and_checklists(browser):
    login(browser,"radek")
    batch=dict(client=1,category="start",owner="radek@example.com",due="2027-01-15",
               items=[dict(title="Audyt",checks=[dict(label="GSC")]),dict(title="Analiza")])
    count=len(browser.get("/api/workspace").json()["tasks"])
    bad={**batch,"items":[batch["items"][0],dict(title=" ")]}
    assert browser.post("/api/task-batch",json=bad).status_code==422
    assert len(browser.get("/api/workspace").json()["tasks"])==count
    first,second=browser.post("/api/task-batch",json=batch).json()
    path=f"/api/tasks/{first}/plan"
    def row():
        return next(t for t in browser.get("/api/workspace").json()["tasks"] if t["id"]==first)
    assert row()["category"]=="start" and row()["totalChecks"]==1
    plan=browser.get(path).json()
    plan["checks"][0]["done"]=True
    plan["category"]="cycle"
    assert browser.post("/api/tasks",json={**row(),"plan":plan}).status_code==200
    assert browser.post("/api/tasks",json={**row(),"plan":plan,"title":"stale"}).status_code==409
    assert row()["title"]=="Audyt"
    assert browser.post("/api/tasks",json={**row(),"status":2}).status_code==200
    assert row()["doneChecks"]==1 and row()["category"]=="cycle"
    change = dict(category="start", revision=row()["planRevision"])
    assert browser.post("/api/tasks",json={**row(),"plan":change}).status_code==200
    assert row()["category"]=="start" and row()["doneChecks"]==row()["totalChecks"]==1
    assert browser.get(path).json()["checks"]==plan["checks"]
    assert browser.post("/api/tasks",json={**row(),"plan":change}).status_code==409
    browser.put("/api/users/companies",json={"email":"anna@example.com","companies":["3mindset"]})
    assert browser.post("/api/task-batch",json={**batch,"owner":"anna@example.com"}).status_code==422
    login(browser,"anna")
    assert browser.post("/api/task-batch",json=batch).status_code==403
    assert browser.get(path).status_code==403
    login(browser,"julia")
    assert browser.post("/api/task-batch",json=batch).status_code==403
    assert browser.get(path).status_code==403
    assert browser.get("/api/workspace").json()["tasks"] == []
    login(browser,"radek")
    assert browser.delete(f"/api/tasks/{first}").status_code==200
    assert browser.get(path).status_code==404
    assert browser.delete(f"/api/tasks/{second}").status_code==200

def test_offers(browser):
    path="/api/offers"
    login(browser,"radek")
    line=dict(service="Audyt",price=12345,quantity=3,period="once")
    offer=dict(company="Adamczyk.TOP",recipient="Prospect",domain="example.com",
               title="SEO",expires="2027-01-31",currency="PLN",lines=[line])
    for lines in [[],[{**line,"price":-1}],[{**line,"quantity":1.5}]]:
        assert browser.post(path,json={**offer,"lines":lines}).status_code==422
    key=browser.post(path,json=offer).json()["id"]
    item=f"{path}/{key}"
    assert browser.get(item).json()["lines"]==[line]
    assert browser.get(item).json()["content"] is None
    assert browser.get(path+"?q=prosp").json()["rows"][0]["id"]==key
    assert browser.get(path+"?company=3mindset").json()["rows"]==[]
    content=dict(author="Tester",sections=[dict(heading="Cel",body="Więcej zapytań")],
                 subject="Oferta",email="Dzień dobry")
    assert browser.put(item,json={**offer,"content":{**content,"sections":content["sections"]*21}}).status_code==422
    assert browser.put(item,json={**offer,"content":content}).json()["revision"]==2
    assert browser.get(item).json()["content"]==content
    assert browser.put(item,json=offer).status_code==409
    assert browser.delete(item+"?revision=1").status_code==409
    browser.put("/api/users/companies",json={"email":"anna@example.com","companies":["3mindset"]})
    login(browser,"anna")
    assert browser.get(path).json()["rows"]==[]
    assert browser.get(item).status_code==404
    assert browser.post(path,json=offer).status_code==403
    assert browser.put(item,json={**offer,"company":"3mindset","revision":2}).status_code==409
    assert browser.delete(item+"?revision=2").status_code==409
    assert browser.post(path,json={**offer,"company":"3mindset"}).status_code==200
    login(browser,"julia")
    assert browser.get(path).status_code==403
    assert browser.get(item).status_code==403
    assert browser.post(path,json=offer).status_code==403
    login(browser,"radek")
    assert browser.delete(item+"?revision=2").status_code==200
    assert browser.get(item).status_code==404


def test_client_reports(browser, monkeypatch):
    path="/api/projects/1/reports"
    login(browser,"radek")
    samples=browser.get(path).json()
    assert len(samples)==3 and samples[0]["sample"]["clicks"]>0
    url="https://lookerstudio.google.com/reporting/abc-123/page/p_X?params=%7B%7D"
    report=dict(month="2026-11",url=url)
    for bad in [url.replace(".com",".com.evil.test"), url.replace("https","http"),
                "https://lookerstudio.google.com/other", "<iframe></iframe>"]:
        assert browser.post(path,json={**report,"url":bad}).status_code==422
    assert browser.post(path,json={**report,"month":"2026-13"}).status_code==422
    key=browser.post(path,json=report).json()
    assert browser.post(path,json=report).status_code==409
    assert browser.post(path,json={**report,"month":"2026-10"}).status_code==200
    item=f"{path}/{key}"
    login(browser,"julia")
    rows=browser.get(path).json()
    assert [r["month"] for r in rows]==["2026-11","2026-10"]
    assert rows[0]["url"]==url.replace("/reporting/","/embed/reporting/")
    assert browser.get("/api/projects/2/reports").status_code==403
    assert browser.post(path,json=report).status_code==403
    assert browser.put(item,json=report).status_code==403
    assert browser.delete(item+"?revision=1").status_code==403
    login(browser,"radek")
    assert browser.put("/api/users/companies",json={"email":"anna@example.com",
                                                     "companies":["3mindset"]}).status_code==200
    login(browser,"anna")
    assert browser.get(path).status_code==403
    assert browser.post(path,json=report).status_code==403
    assert browser.delete(f"/api/projects/2/reports/{key}?revision=1").status_code==409
    monkeypatch.setattr(db,"demo",False)
    assert browser.get("/api/projects/2/reports").json()==[]
    login(browser,"radek")
    assert browser.put(item,json={**report,"url":rows[0]["url"]}).json()==2
    assert browser.delete(item+"?revision=1").status_code==409
    assert browser.delete(item+"?revision=2").status_code==200
    assert browser.get(path).json()[0]["month"]=="2026-10"


def test_time_switch_and_permissions(browser,monkeypatch):
    stamp=[100000]
    monkeypatch.setattr(main.tracking,"now",lambda:stamp[0])
    login(browser,"radek")
    first=browser.post("/api/time/1/start").json()
    stamp[0]+=10500
    assert browser.post("/api/time/1/start").json()==first
    second=browser.post("/api/time/2/start").json()
    snapshot=browser.get("/api/time").json()
    assert snapshot["totals"]=={"1":10500}
    assert [r["task"] for r in snapshot["active"]]==[2]
    login(browser,"anna")
    assert browser.post("/api/time/2/stop",json=dict(entry=second)).status_code==409
    assert browser.delete(f"/api/time/1/entries/{first}").status_code==404
    assert browser.put(f"/api/time/1/entries/{first}",json={"seconds":5}).status_code==404
    assert browser.post("/api/time/1/start").status_code==200
    assert len(browser.get("/api/time").json()["active"])==2
    history=browser.get("/api/time/1").json()
    assert len({row["person"] for row in history})==2
    assert all("email" not in row for row in history)
    stamp[0]+=3200
    login(browser,"radek")
    assert browser.post("/api/time/2/stop",json=dict(entry=second)).status_code==200
    assert browser.get("/api/time/2").json()[0]["duration"]==3200
    assert browser.put("/api/users/companies",json={"email":"anna@example.com",
                                                    "companies":["3mindset"]}).status_code==200
    login(browser,"anna")
    assert browser.get("/api/time").json()["active"]==[]
    assert browser.get("/api/time").json()["totals"]=={"2":3200}
    assert browser.get("/api/time/1").status_code==403
    assert browser.post("/api/time/1/start").status_code==403
    login(browser,"julia")
    assert browser.get("/api/time").status_code==403
    assert browser.get("/api/time/1").status_code==403
    assert browser.post("/api/time/1/start").status_code==403


def test_time_manual_finish_and_delete(browser):
    login(browser,"anna")
    path="/api/time/1"
    entry=browser.post(path+"/entries",json={"seconds":1200}).json()
    assert browser.put(f"{path}/entries/{entry}",json={"seconds":3600}).status_code==200
    assert browser.get("/api/time").json()["totals"]["1"]==3600000
    assert browser.delete(f"{path}/entries/{entry}").status_code==200
    assert browser.post(path+"/entries",json={"seconds":0}).status_code==422
    browser.post(path+"/start")
    task=next(t for t in browser.get("/api/workspace").json()["tasks"] if t["id"]==1)
    browser.post("/api/tasks",json={**task,"status":3})
    assert browser.get("/api/time").json()["active"]==[]
    assert len(browser.get(path).json())==1
    assert browser.delete("/api/tasks/1").status_code==200
    assert browser.get("/api/time").json()["totals"]=={}

def test_employee_overview(browser, monkeypatch):
    from server import tracking
    from datetime import datetime
    from zoneinfo import ZoneInfo

    path="/api/overview"
    login(browser,"radek")
    now=int(datetime(2026,12,24,10,tzinfo=ZoneInfo("Europe/Warsaw")).timestamp()*1000)
    monkeypatch.setattr(tracking,"now",lambda:now)
    first=browser.get(path).json()
    day,week,month=first["starts"]
    assert day>week>month and first["totals"]==[0,0,0]
    with db.engine.begin() as conn:
        for start in (day-1000,week-1000,month-1000):
            conn.execute(tracking.entries.insert().values(task=1,email="radek@example.com",
                name="Radek",started=start,duration=2000))
    browser.post("/api/time/2/entries",json=dict(seconds=10))
    assert browser.get(path).json()["totals"]==[11000,13000,15000]
    assert browser.get(path+"?company=Adamczyk.TOP").json()["totals"]==[1000,3000,5000]
    assert browser.put(path+"/goal",json=dict(company="",month="2026-12",hours=145,target=12)).is_success
    assert browser.get(path).json()["goal"]==dict(hours=145,target=12)
    assert browser.get(path+"?company=3mindset").json()["goal"] is None
    assert browser.get(path+"?company=invalid").status_code==403
    browser.post("/api/portal/1/changes",json=dict(title="Test",body="Change"))
    assert browser.get(path).json()["approvals"][0]["kind"]=="changes"
    hook=path+"/signals/1"
    monkeypatch.setenv("CRM_PROJECT_KEYS",'{"1":"test-key"}')
    payload=dict(source="cms",severity="critical",reference="1",title="Error")
    assert browser.post(hook,json=payload).status_code==403
    headers={"X-Project-Key":"test-key"}
    assert browser.post(hook,json=payload,headers=headers).is_success
    assert browser.get(path).json()["issues"][0]["title"]=="Error"
    assert not browser.get(path+"?company=3mindset").json()["issues"]
    assert browser.post(hook,json={**payload,"severity":"resolved"},headers=headers).is_success
    assert not browser.get(path).json()["issues"]
    login(browser,"anna")
    assert browser.get(path).json()["totals"]==[0,0,0]
    assert browser.get(path).json()["goal"] is None
    browser.post("/api/comments",json=dict(client=1,body="Team",channel="team"))
    login(browser,"julia")
    assert browser.get(path).status_code==403
    assert browser.post(path+"/read/1").status_code==403
    browser.post("/api/comments",json=dict(client=1,body="Client"))
    login(browser,"radek")
    rows=browser.get(path).json()["messages"]
    assert [r["channel"] for r in rows]==["client","team"]
    assert browser.post(path+"/read/"+str(rows[0]["last"])).is_success
    assert [r["channel"] for r in browser.get(path).json()["messages"]]==["team"]
    login(browser,"anna")
    assert [r["channel"] for r in browser.get(path).json()["messages"]]==["client"]


def test_google(browser,monkeypatch):
    monkeypatch.setattr(main,"demo",False)
    monkeypatch.setattr(main,"google_id","example")
    claims=dict(sub="123",email="radek@example.com",email_verified=False)
    monkeypatch.setattr(main.id_token,"verify_oauth2_token",lambda *args:claims)
    assert login(browser,"token").status_code==403
    claims["email_verified"]=True
    assert login(browser,"token").status_code==200
    claims["sub"]="other"
    assert login(browser,"token").status_code==403


def test_manager_and_onboarding(browser):
    login(browser,"radek")
    def workspace():
        return browser.get("/api/workspace").json()
    account = dict(workspace()["clients"][0], manager="anna@example.com",
                   cms="Shoper", technologies="PHP, GA4", onboarding="2027-01-30")
    for _ in range(2):
        assert browser.post("/api/clients",json=account).json()==1
    tasks = [r for r in workspace()["tasks"] if r["category"]=="start"]
    assert len(tasks)==4 and sum(r["totalChecks"] for r in tasks)==40
    assert all(r["owner"]==account["manager"] for r in tasks)
    task = dict(title="Auto",client=1,due="2027-01-01",status=1)
    key = browser.post("/api/tasks",json=task).json()
    def owner():
        return next(r["owner"] for r in workspace()["tasks"] if r["id"]==key)
    assert owner()==account["manager"]
    browser.post("/api/tasks",json=dict(task,id=key,owner="radek@example.com"))
    browser.post("/api/tasks",json=dict(task,id=key,status=2))
    assert owner()=="radek@example.com"
    browser.put("/api/users/companies",json={"email":account["manager"],"companies":["3mindset"]})
    assert workspace()["clients"][0]["manager"] is None
    assert browser.post("/api/clients",json=account).status_code==422
    login(browser,"julia")
    c=workspace()["clients"][0]
    assert set(c) == {"name", "domain", "id", "company"}


def test_link_budget_across_pages_and_scopes(browser):
    login(browser,"radek")
    path="/api/seo/backlinks"
    link=dict(portal="Portal",platform="WhitePress",rel="follow",target="/",status=0,period="2027-01")
    for i in range(26):
        assert browser.post(path+"/1",json=dict(link,budget=10001,cost=9900)).status_code==200
    browser.post(path+"/1",json=dict(link,cost=300))
    browser.post(path+"/1",json=dict(link,budget=0,cost=100))
    browser.post(path+"/1",json=dict(link,period="2027-02",budget=501))
    browser.post(path+"/2",json=dict(link,budget=13000))
    result=browser.get(path+"?cid=1&period=2027-01").json()
    assert len(result["rows"])==25 and result["remaining"]==26*101-100
    assert [r["remaining"] for r in result["rows"][:3]]==[-100,None,101]
    assert browser.get(path+"?cid=1&period=2027-02").json()["remaining"]==501
    assert browser.get(path+"?status=2").json()["remaining"]==0
    assert browser.post(path+"/2",json=dict(link,status=2)).status_code==422
    browser.put("/api/users/companies",json={"email":"anna@example.com","companies":["3mindset"]})
    login(browser,"anna")
    assert browser.get(path).json()["remaining"]==13000


def test_measurements_are_separate_from_google_and_scoped(browser):
    login(browser,"radek")
    path="/api/projects/1/analytics"
    data=dict(day="2027-01-02",metrics=dict(ctr=1.5,ah3=5,mentions=0))
    key=browser.post(path,json=data).json()
    assert browser.post(path,json=data).status_code==409
    assert browser.post(path,json=dict(data,metrics={"unknown":1})).status_code==422
    row=browser.get(path).json()[0]
    assert row["metrics"]==data["metrics"]
    assert browser.get("/api/projects/2/analytics").json()==[]
    assert browser.put(f"{path}/{key}",json=row).json()==2
    assert browser.put(f"{path}/{key}",json=row).status_code==409
    login(browser,"julia")
    assert browser.get(path).status_code==403
    assert browser.delete(f"{path}/{key}?revision=2").status_code==403


def test_multi_domain_portal_and_chat(browser):
    login(browser,"radek")
    path = "/api/users/domains"
    account = {"email":"julia@example.com","domains":[1,2]}
    assert browser.put(path,json=account).status_code == 200
    assert browser.put(path,json={**account,"domains":[]}).status_code == 422
    assert browser.put(path,json={**account,"domains":[999]}).status_code == 422
    assert browser.post("/api/users",json={"email":"second@example.com","role":"client",
        "name":"Test","domains":[2,3]}).status_code == 200
    for channel in ("team","client"):
        assert browser.post("/api/comments",json={"client":2,"body":channel,"channel":channel}).is_success
    assert browser.get("/api/comments/2?channel=team").json()[0]["body"] == "team"
    latest = browser.get("/api/comments/2?channel=team").json()[0]["id"]
    assert browser.get(f"/api/comments/2?channel=team&after={latest}").json() == []
    login(browser,"julia")
    assert browser.put(path,json=account).status_code == 403
    w = browser.get("/api/workspace").json()
    assert [r["company"] for r in w["clients"]] == ["Adamczyk.TOP","3mindset"]
    assert [r["client"] for r in browser.get("/api/report?cid=2").json()["totals"]] == [2]
    assert [r["body"] for r in browser.get("/api/comments/2").json()] == ["client"]
    assert browser.get("/api/comments/2?channel=team").status_code == 403
    assert browser.post("/api/comments",json={"client":2,"body":"X","channel":"team"}).status_code == 403
    for url in ("projects/1/links","projects/1/list/content","portal/3","report?cid=3","report?cid=0"):
        assert browser.get("/api/"+url).status_code == 403
    login(browser,"second")
    assert browser.get("/api/portal/1").status_code == 403
    login(browser,"radek")
    assert browser.put(path,json={**account,"domains":[2]}).is_success
    login(browser,"julia")
    assert browser.get("/api/portal/1").status_code == 403
    assert browser.get("/api/comments/1").status_code == 403
    assert browser.get("/api/report").json()["totals"][0]["client"] == 2


def test_portal_content_versions(browser):
    login(browser,"radek")
    root="/api/projects/1/content"
    article=dict(title="A",body="Public",brief={"comment":"Internal"},status=0)
    key=browser.post(root,json=article).json()
    url=f"{root}/{key}"
    decision=f"/api/portal/1/articles/{key}/decision"
    login(browser,"julia")
    assert browser.get(url).status_code == 404
    assert browser.get("/api/portal/1").json()["articles"] == []
    login(browser,"radek")
    assert browser.put(url,json={**article,"status":3}).json()==2
    vote=dict(approved=True,revision=2,note="OK")
    assert browser.post(decision,json=vote).status_code==403
    login(browser,"julia")
    assert "brief" not in browser.get(url).json()
    assert browser.post(decision,json={**vote,"revision":1}).status_code==409
    assert browser.post(decision,json=vote).json()==3
    assert browser.post(decision,json=vote).status_code==409
    row=browser.get(url).json()
    assert row["status"]==2 and row["decision"]["author"]=="Julia Mazur"
    login(browser,"radek")
    assert browser.put(url,json={**article,"status":3,"revision":3,"body":"Edited"}).json()==4
    login(browser,"julia")
    assert browser.get(url).json()["decision"] is None
    assert browser.post(decision,json={"revision":4,"approved":False,"note":"Edit"}).json()==5
    login(browser,"radek")
    row=browser.get(url).json()
    assert row["status"]==11 and row["decision"]["note"]=="Edit"
    assert browser.put(url,json={**row,"status":4,"target":"/news","body":"New"}).json()==6
    login(browser,"julia")
    assert browser.get(url).json()["target"]=="https://nordichome.pl/news"
    assert browser.post(decision,json={**vote,"revision":6}).status_code==409


def test_portal_activity_and_consent(browser):
    login(browser,"radek")
    root="/api/portal/1"
    summary=dict(month="2026-10",body="Summary")
    key=browser.post(root+"/summaries",json=summary).json()
    assert browser.post(root+"/summaries",json=summary).status_code==409
    assert browser.put(f"{root}/summaries/{key}",json={**summary,"body":"Updated"}).json()==2
    change=dict(title="Navigation",body="Details")
    item=browser.post(root+"/changes",json=change).json()
    url=f"{root}/changes/{item}"
    login(browser,"julia")
    data=browser.get(root).json()
    assert data["service"]["email"]=="radek@example.com"
    assert data["specialist"]["email"]=="anna@example.com"
    assert data["summaries"][0]["body"]=="Updated"
    assert browser.post(root+"/summaries",json=summary).status_code==403
    assert browser.post(root+"/changes",json=change).status_code==403
    assert browser.post(url+"/decision",json={"approved":False,"revision":1}).json()==2
    assert browser.post(url+"/decision",json={"approved":True,"revision":2}).status_code==409
    login(browser,"radek")
    assert browser.delete(url+"?revision=2").status_code==409
    assert browser.get(root).json()["changes"][0]["decision"]["approved"] is False
    browser.put("/api/users/companies",json={"email":"anna@example.com","companies":["3mindset"]})
    assert browser.get(root).json()["specialist"] is None
    login(browser,"anna")
    assert browser.get(root).status_code==403
    assert browser.post(root+"/changes",json=change).status_code==403


def test_portal_migration_and_internal_chat_scope(browser):
    login(browser,"radek")
    with db.engine.begin() as conn:
        conn.execute(db.domains.delete())
        conn.execute(db.comments.insert().values(client=1,author="Test",body="Legacy",created=1))
        conn.execute(db.comments.insert().values(client=1,author="Test",body="Internal",created=2,channel="team"))
    db.init()
    db.init()
    assert browser.get("/api/comments/1?channel=team").json()[0]["body"] == "Internal"
    assert browser.post("/api/comments",json={"client":1,"channel":"team","body":"Private"}).is_success
    project=browser.get("/api/workspace").json()["clients"][0]
    assert browser.post("/api/clients",json={**project,"company":"3mindset"}).is_success
    assert browser.get("/api/comments/1?channel=team").json()==[]
    login(browser,"julia")
    assert [r["body"] for r in browser.get("/api/comments/1").json()] == ["Legacy"]
    assert browser.get("/api/workspace").json()["clients"][0]["company"]=="3mindset"


def test_client_knowledge_isolation(browser):
    library = "/api/portal/1/knowledge"
    other = "/api/portal/2/knowledge"
    page = dict(title="Przewodnik", folder="Podstawy", body="## Pierwsze kroki")
    assert browser.get(library).status_code == 401
    login(browser, "radek")
    assert browser.post(library, json={**page,"body":" "}).status_code == 422
    key = browser.post(library, json=page).json()
    item = f"{library}/{key}"
    assert browser.get(other).json() == []
    assert browser.get(f"{other}/{key}").status_code == 404
    assert browser.put(f"{other}/{key}",json={**page,"revision":1}).status_code == 409
    assert browser.delete(f"{other}/{key}?revision=1").status_code == 409
    assert browser.post("/api/pages",json={**page,"kind":"doc","title":"Only staff"}).is_success
    assert "Przewodnik" not in str(browser.get("/api/workspace").json()["pages"])
    assert browser.put("/api/users/companies",json={"email":"anna@example.com",
                       "companies":["3mindset"]}).is_success
    login(browser, "anna")
    assert browser.get(library).status_code == 403
    assert browser.get(item).status_code == 403
    assert browser.post(library,json=page).status_code == 403
    assert browser.put(item,json={**page,"revision":1}).status_code == 403
    assert browser.delete(item+"?revision=1").status_code == 403
    assert browser.post(other,json={**page,"title":"Other domain"}).is_success
    login(browser,"julia")
    names = [entry["title"] for entry in browser.get(library).json()]
    assert "Przewodnik" in names and "Only staff" not in names and "Other domain" not in names
    assert browser.get("/api/workspace").json()["pages"] == []
    assert browser.get(item).json()["body"] == page["body"]
    assert browser.get(other).status_code == 403
    assert browser.get(other+"/1").status_code == 403
    assert browser.post(library,json=page).status_code == 403
    assert browser.put(item,json={**page,"revision":1}).status_code == 403
    assert browser.delete(item+"?revision=1").status_code == 403
    login(browser,"radek")
    edited = {**page,"body":"Nowa treść","revision":1}
    assert browser.put(item,json=edited).json() == 2
    assert browser.put(item,json=edited).status_code == 409
    assert browser.delete(item+"?revision=1").status_code == 409
    assert browser.get(item).json()["body"] == "Nowa treść"
    assert browser.delete(item+"?revision=2").is_success
    assert browser.get(item).status_code == 404
    assert browser.put("/api/users/domains",json={"email":"julia@example.com","domains":[2]}).is_success
    login(browser,"julia")
    assert browser.get(library).status_code == 403
    assert [r["title"] for r in browser.get(other).json()] == ["Other domain"]


def test_employee_positions_do_not_grant_permissions(browser):
    login(browser, "radek")
    path = "/api/users/employee"
    member = dict(name="Test", role="staff", email="test@example.com",
                  companies=["3mindset"], position="ceo")
    assert browser.post("/api/users", json={**member, "position":"admin"}).status_code == 422
    assert browser.post("/api/users", json={**member, "role":"client", "domains":[1]}).status_code == 422
    assert browser.post("/api/users", json=member).is_success
    changes = {"email": member["email"], "position": "copywriter"}
    login(browser, "test")
    session = browser.get("/api/session").json()
    assert session["user"]["position"] == "ceo" and session["user"]["role"] == "staff"
    assert session["companies"] == ["3mindset"]
    assert browser.get("/api/portal/1").status_code == 403
    assert browser.put(path, json=changes).status_code == 403
    assert browser.post("/api/users", json=member).status_code == 403
    login(browser, "julia")
    assert browser.put(path, json=changes).status_code == 403
    login(browser, "radek")
    assert browser.put(path, json={**changes,"email":"julia@example.com"}).status_code == 422
    assert browser.put(path, json={**changes,"companies":[]}).status_code == 422
    assert browser.put(path, json={**changes,"position":"invalid"}).status_code == 422

    def employee():
        return next(u for u in browser.get("/api/workspace").json()["users"]
                    if u["email"] == member["email"])

    assert employee()["position"] == "ceo"
    for position in ("copywriter", "seo", "account_manager", None):
        assert browser.put(path, json={**changes,"position":position}).is_success
        assert employee()["position"] == position
        assert employee()["companies"] == ["3mindset"]
    assert browser.put(path, json={**changes,"companies":["Baltic Digital"]}).is_success
    db.init()
    assert employee()["position"] == "copywriter"
    assert employee()["companies"] == ["Baltic Digital"]
    assert browser.put("/api/users/companies", json={"email":member["email"],"companies":["3mindset"]}).is_success
    assert employee()["position"] == "copywriter"

    admin = {"email":"radek@example.com","position":"seo"}
    assert browser.put(path, json={**admin,"companies":["3mindset"]}).status_code == 422
    assert browser.put(path, json=admin).is_success
    session = browser.get("/api/session").json()
    assert session["user"]["role"] == "admin" and session["user"]["position"] == "seo"
    assert session["companies"] == db.companies

def test_connectors_scope_and_psi_limits(browser,monkeypatch):
    from server import connectors
    login(browser,"julia")
    assert browser.get("/api/google/1").status_code==403
    assert browser.post("/api/google/quota/calendar").status_code==403
    login(browser,"radek")
    assert browser.get("/api/google/1").json()["months"]==[]
    url="/api/google/1/speed"
    assert browser.post(url,json={"url":"https://example.com","device":"mobile"}).status_code==422
    class Result:
        status_code=200
        def raise_for_status(self): pass
        def json(self):
            return {"lighthouseResult":{"categories":{"performance":{"score":0.92}},"audits":{}}}
    monkeypatch.setattr(connectors.requests,"get",lambda *a,**kw: Result())
    for i in range(7):
        response=browser.post(url,json={"url":"/abc","device":"mobile"})
        assert response.status_code==(429 if i==6 else 200)
    history=browser.get("/api/google/1").json()["speed"]
    assert len(history)==6 and history[0]["data"]["scores"]["performance"]==92
    assert browser.post("/api/google/1/observation",json={"url":"javascript:test","note":"abc"}).status_code==422
    assert browser.post("/api/google/1/observation",json={"url":"https://example.org","note":"abc"}).status_code==200
    assert browser.get("/api/google/2").json()["observations"]==[]

def test_monthly_idempotent(browser,monkeypatch):
    from server import connectors
    from datetime import date
    from sqlalchemy import select
    class Clock(date):
        @classmethod
        def today(cls): return date.today().replace(day=6)
    monkeypatch.setattr(connectors,"date",Clock)
    connectors.monthly(1)
    connectors.monthly(1)
    with db.engine.connect() as conn:
        rows=conn.execute(select(connectors.summaries)).all()
        assert len(rows)==1
        assert rows[0].data["current"]["days"]>=28

def test_client_billing_and_optional_details(browser):
    login(browser,"radek")
    rows=lambda: browser.get("/api/workspace").json()["clients"]
    form=dict(rows()[0],billing="collection")
    assert browser.post("/api/clients",json=form).status_code==200
    assert rows()[0]["billing"]=="collection"
    # Older clients of the API omit the field; saving must not reset it.
    form.pop("billing")
    assert browser.post("/api/clients",json=form).status_code==200
    assert rows()[0]["billing"]=="collection"
    assert browser.post("/api/clients",json=dict(form,billing="unknown")).status_code==422
    ids=[]
    for name in ("Bez strony","Druga bez strony"):
        response=browser.post("/api/clients",json=dict(name=name,company="3mindset",lang="pl"))
        assert response.status_code==200
        ids.append(response.json())
    added=[c for c in rows() if c["id"] in ids]
    assert [c["domain"] for c in added]==["",""] and added[0]["billing"]==""
    assert browser.post("/api/clients",json=added[0]).status_code==200
    link=dict(source="https://example.org/a",target="https://example.com/",status=0)
    assert browser.post(f"/api/seo/backlinks/{ids[0]}",json=link).status_code<500
    assert browser.post(f"/api/google/{ids[0]}/speed",json={"url":"https://example.com","device":"mobile"}).status_code==422
    login(browser,"julia")
    assert "billing" not in browser.get("/api/workspace").json()["clients"][0]
