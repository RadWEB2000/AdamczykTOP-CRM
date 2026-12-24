import os
import random
from datetime import date, timedelta
from math import sin
from dotenv import load_dotenv
from sqlalchemy import (create_engine, MetaData, Table, Column as C, Integer as I,
                        String as S, Date, Float, ForeignKey as FK, Index, select, inspect)
from sqlalchemy.schema import CreateColumn

load_dotenv()
demo = os.getenv("CRM_DEMO") == "1"
admin = "radek@example.com" if demo else os.getenv("ADMIN_EMAIL", "").strip().lower()
google_id = "" if demo else os.getenv("GOOGLE_CLIENT_ID", "")
url = "sqlite:///demo.sqlite" if demo else os.getenv("DATABASE_URL", "sqlite:///crm.sqlite")
engine = create_engine(url, pool_pre_ping=True)
meta = MetaData()
companies = ["Adamczyk.TOP", "3mindset", "Baltic Digital"]
clients = Table("clients", meta,
    C("id", I, primary_key=True), C("name", S), C("domain", S, unique=True),
    C("company", S, index=True), C("contact", S), C("email", S), C("lang", S),
    C("gsc", S, default=""), C("ga", S, default=""),
    C("manager", S), C("specialist", S), C("cms", S), C("technologies", S),
    C("billing", S))
users = Table("users", meta, C("email", S, primary_key=True), C("name", S),
    C("role", S), C("position", S), C("client", I, FK("clients.id")), C("subject", S, unique=True))
memberships = Table("memberships", meta,
    C("email", S, FK("users.email"), primary_key=True),
    C("company", S, primary_key=True))
domains = Table("account_domains", meta,
    C("email", S, FK("users.email"), primary_key=True),
    C("client", I, FK("clients.id"), primary_key=True))
sessions = Table("sessions", meta, C("token", S, primary_key=True),
    C("email", S, FK("users.email"), index=True), C("expires", Float))
tasks = Table("tasks", meta, C("id", I, primary_key=True), C("client", I, FK("clients.id")),
    C("title", S), C("body", S), C("status", I), C("due", Date), C("owner", S))
Index("task_scope", tasks.c.client, tasks.c.status, tasks.c.due)
comments = Table("comments", meta, C("id", I, primary_key=True),
    C("client", I, FK("clients.id"), index=True), C("author", S), C("body", S), C("created", Float), C("sender", S), C("channel", S))
pages = Table("pages", meta, C("id", I, primary_key=True), C("title", S),
    C("body", S), C("kind", S), C("folder", S))
knowledge = Table("client_knowledge", meta,
    C("id", I, primary_key=True), C("client", I, FK("clients.id"), nullable=False, index=True),
    C("folder", S, nullable=False), C("title", S, nullable=False), C("body", S, nullable=False),
    C("revision", I, nullable=False, default=1), sqlite_autoincrement=True)
daily = Table("daily", meta, C("client", I, FK("clients.id"), primary_key=True),
    C("day", Date, primary_key=True, index=True), C("clicks", I), C("impressions", I),
    C("position", Float), C("sessions", I), C("events", Float))

def demo_billing(i):
    return ["ok", "ok", "late", "ok", "paused", "ok", "ok", "collection"][i%8]

def demo_site(i):
    return dict(billing=demo_billing(i), manager=admin, specialist="anna@example.com", cms=["WordPress","Shopify","PrestaShop"][i%3],
                technologies=["WooCommerce, PHP, GA4", "Liquid, GA4", "PHP, MySQL, GTM"][i%3])

def init():
    new_demo_library = demo and not inspect(engine).has_table(knowledge.name)
    meta.create_all(engine)
    with engine.begin() as db:
        # create_all does not extend existing SQLite or PostgreSQL tables.
        for name, additions in {
            "users": ["position"],
            "clients": ["manager", "cms", "technologies", "specialist", "billing"],
            "comments": ["sender", "channel"],
            "project_urls": ["optimization"],
            "content": ["brief", "decision"],
            "offers": ["content"],
            "time_entries": ["manual"],
            "backlinks": ["period", "portal", "platform", "document", "linking", "budget", "cost"],
        }.items():
            if name not in meta.tables:
                continue
            existing = {c["name"] for c in inspect(db).get_columns(name)}
            for key in additions:
                if key not in existing:
                    column = CreateColumn(meta.tables[name].c[key]).compile(dialect=db.dialect)
                    db.exec_driver_sql(f"ALTER TABLE {name} ADD COLUMN {column}")
            if demo and name == "users" and "position" not in existing:
                db.execute(users.update().where(users.c.email == admin, users.c.role == "admin")
                           .values(position="ceo"))
                db.execute(users.update().where(users.c.email == "anna@example.com",
                           users.c.role == "staff").values(position="seo"))
            if demo and name == "clients" and "specialist" not in existing:
                db.execute(clients.update().where(clients.c.id == 1, clients.c.domain == "nordichome.pl",
                    clients.c.company.in_(select(memberships.c.company).where(
                        memberships.c.email == "anna@example.com"))).values(specialist="anna@example.com"))
            if demo and name == "clients" and "billing" not in existing:
                for i in range(12):
                    db.execute(clients.update().where(clients.c.id == i+1,
                               clients.c.email == f"kontakt{i}@example.com").values(billing=demo_billing(i)))
            if demo and name == "clients" and not existing.intersection(additions):
                for i in range(12):
                    db.execute(clients.update().where(clients.c.id == i+1,
                               clients.c.email == f"kontakt{i}@example.com").values(**demo_site(i)))
        if admin and not db.scalar(select(users.c.email).where(users.c.email == admin)):
            db.execute(users.insert().values(email=admin, name="Radosław Adamczyk" if demo else admin,
                                             role="admin", position="ceo" if demo else None))
            if demo:
                seed(db)
        if new_demo_library and db.scalar(select(clients.c.id).where(
                clients.c.id == 1, clients.c.domain == "nordichome.pl")):
            db.execute(knowledge.insert(), [
                dict(client=1, folder="Raporty", title="Jak czytać wyniki SEO?",
                     body="W zakładce **Wyniki** wybierz ostatnie 7, 30 lub 90 dni. Procent obok wyniku pokazuje zmianę względem poprzedniego okresu tej samej długości.\n\n"
                          "## Google Search Console\nKliknięcia pokazują, ile razy użytkownicy przeszli z wyszukiwarki na stronę. Wyświetlenia mówią, ile razy strona pojawiła się w wynikach.\n\n"
                          "## Google Analytics 4\nSesje obejmują ruch z różnych źródeł. Dlatego ich liczba może się różnić od liczby kliknięć w Google."),
                dict(client=1, folder="Współpraca", title="Jak zgłosić poprawki do tekstu?",
                     body="1. Otwórz zakładkę **Treści** i wybierz tekst oznaczony **Do akceptacji**.\n"
                          "2. W polu **Uwagi** wskaż fragment i opisz, co warto zmienić.\n"
                          "3. Wybierz **Poproś o poprawki** i potwierdź decyzję.\n\n"
                          "Dodatkowe wskazówki możesz przekazać na czacie projektu.")
            ])
        # Bind messages from the initial two-channel demo to their current company.
        company = select(clients.c.company).where(clients.c.id == comments.c.client).scalar_subquery()
        db.execute(comments.update().where(comments.c.channel == "team", company.is_not(None))
                   .values(channel="team:" + company))
        legacy_clients = select(users.c.email, users.c.client).where(
            users.c.role == "client", users.c.client.is_not(None),
            ~users.c.email.in_(select(domains.c.email)))
        db.execute(domains.insert().from_select(["email","client"], legacy_clients))
        # Legacy staff had access to every company. New staff always have at least one.
        legacy = select(users.c.email).where(
            users.c.role == "staff", ~users.c.email.in_(select(memberships.c.email)))
        for email in db.scalars(legacy).all():
            db.execute(memberships.insert(), [dict(email=email, company=c) for c in companies])

def seed(db):
    rng = random.Random(42)
    today = date.today()
    db.execute(users.insert().values(email="anna@example.com", role="staff", position="seo", name="Anna Nowak"))
    names = ["Nordic Home", "FitZone", "GreenLeaf", "Lumina", "Bento Studio", "Forma",
             "Velora", "MediCare", "Coffeedesk", "Koda", "Urban Space", "Surf House"]
    people = ["Julia Mazur", "Marek Wilk", "Joanna Mak", "Ola Bąk", "Kamil Stach", "Alicja Nowik"]
    wave = [0,2,7,5,14,16,8,7,12,22,18,24,31,20,18,22,34,41,33,30,39,47,44,55,43,41,48,57,51,63]
    data = []
    for i, name in enumerate(names):
        domain = name.lower().replace(" ", "") + [".pl",".com",".pl",".es"][i%4]
        db.execute(clients.insert().values(name=name, domain=domain, company=companies[i%3],
            **demo_site(i),
            contact=people[i%6], email=f"kontakt{i}@example.com", lang=["pl","en","pl","es"][i%4]))
        for n in range(180):
            idx = n%30
            clicks = int((52 + wave[idx] if n>=150 else 38 + idx*.96 + 6*sin(idx*1.6)+7*sin(idx*.55))
                         * (13-i)*2.65 * rng.uniform(.79,1.21) + 10)
            impressions = int(clicks/(.034+.005*sin(idx*.8)+rng.uniform(-.005,.005)+n*.000049))
            data.append(dict(client=i+1, day=today-timedelta(days=180-n), clicks=clicks,
                impressions=impressions, position=16-n/23+sin(idx*.95)+rng.random()*2,
                sessions=int(clicks*1.27), events=int(clicks*.034)))
    db.execute(daily.insert(), data)
    db.execute(users.insert().values(email="julia@example.com", role="client", client=1, name=people[0]))
    titles = ["Audyt techniczny strony", "Optymalizacja meta tagów", "Analiza słów kluczowych",
              "Raport miesięczny SEO", "Weryfikacja indeksacji", "Plan treści na blog",
              "Poprawa Core Web Vitals", "Analiza konkurencji", "Aktualizacja mapy witryny",
              "Przegląd linków wewnętrznych","Wdrożenie FAQ","Optymalizacja grafik"]
    for i in range(48):
        db.execute(tasks.insert().values(title=titles[(i+i//12*3)%12], client=i%12+1,
            body="", status=([1,0,2,0][i%4] if i<24 else 1 if i<30 else 3),
            due=today+timedelta(days=i//2), owner=admin if i%5!=4 else "anna@example.com"))
    for title, body, folder, kind in [
        ("Audyt techniczny", "## Indeksacja\n- [ ] Sprawdź robots.txt i sitemap.xml\n- [ ] Zweryfikuj adresy kanoniczne\n- [ ] Sprawdź błędy 404 i przekierowania","SEO","template"),
        ("Raport miesięczny", "Porównaj ruch z poprzednim miesiącem. Opisz wyniki, wnioski i plan działań.","Raporty","template"),
        ("Start współpracy", "## Dostępy\nPoproś o dostęp do Google Search Console i GA4.\n\n## Pierwsze spotkanie\n- Ustal cele biznesowe i rynki.\n- Wybierz osobę kontaktową.\n- Uzgodnij sposób raportowania.","Procesy","doc"),
        ("Kontrola indeksacji","## Google Search Console\nOtwórz raport **Indeksowanie stron**. Sprawdź wykluczenia oraz datę ostatniego odczytu mapy witryny.","SEO","doc")]:
        db.execute(pages.insert().values(title=title, body=body, kind=kind, folder=folder))
