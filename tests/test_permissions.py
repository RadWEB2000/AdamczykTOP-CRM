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
    assert all(t["client"]==1 for t in workspace["tasks"])
    assert [r["client"] for r in browser.get("/api/report?cid=2").json()["totals"]]==[1]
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
    assert browser.post(root+path+"/comments",json={"body":"Uwagi"}).status_code==200
    assert browser.get(root+path).json()["comments"][0]["body"]=="Uwagi"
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
