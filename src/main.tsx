import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { gsap } from "gsap";
import Lenis from "lenis";
import {
  LayoutDashboard,
  FilePenLine,
  FileSignature,
  Link2,
  Wrench,
  UsersRound,
  ContactRound,
  KanbanSquare,
  BookOpen,
  Files,
  Settings2,
  Search,
  Bell,
  BellOff,
  Plus,
  CalendarDays,
  ChevronDown,
  ChevronsUpDown,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  Menu,
  ArrowLeft,
  ArrowRight,
  Pencil,
  RefreshCw,
  LogOut,
  Globe,
  Square,
  CheckSquare,
  CircleCheck,
  CircleHelp,
} from "lucide-react";
import {
  roleName,
  positionNames,
  type Session,
  type Workspace,
  type User,
  type Client,
  type Task,
  type Doc,
  type Report,
  type Lang,
  type T,
  languages,
  api,
  translate,
  message,
  iso,
  dayLabel,
  shift,
  statusLabels,
  completedStatus,
  isDone,
} from "./model";
import { Trend, Donut, SourceChart } from "./charts";
import { ClientTabs, Shortcuts, Records } from "./projects";
import { Reports } from "./reports";
import { Dialog } from "./Dialog";
import { Portal } from "./Portal";
import { Brand, CompanyLogo } from "./Brand";
import { CompanySwitch } from "./CompanySwitch";
import { Changelog, VersionButton } from "./releases";
import {
  ClientTable,
  ClientTasks,
  Board,
  SiteStack,
  CustomerDetails,
  Library,
  Access,
} from "./views";
import { ClientForm, TaskForm, DocForm, AccessForm } from "./forms";
import "lenis/dist/lenis.css";
import "./style.css";
import "./projects.css";
import { SeoList, SeoTools } from "./seo";
import "./seo.css";
import { TimeProvider, ActiveTimer } from "./tracking";
import "./tracking.css";
import "./work.css";
import "./portal.css";
import { Analytics } from "./analytics";
import { Offers } from "./offers";
import { Employees } from "./Employees";
import { Overview } from "./Overview";
import { ClientList } from "./ClientList";
import { Calendar, Hub } from "./Hub";
import { GoogleTools } from "./GoogleTools";
import {
  createKeys,
  Help,
  type CreateKind,
  helpTitle,
  isTyping,
  pageKeys,
  searchShortcut,
} from "./Help";
const seoPages = ["content", "backlinks", "tools", "offers"];

function Login({
  session,
  login,
  t,
}: {
  session: Session;
  login: (s: string) => void;
  t: T;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!session.googleId) return;
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.onload = () => {
      const g = (window as any).google.accounts.id;
      g.initialize({
        client_id: session.googleId,
        callback: (r: { credential: string }) => login(r.credential),
      });
      g.renderButton(ref.current, { theme: "outline", size: "large" });
    };
    document.head.append(script);
    return () => script.remove();
  }, [session.googleId]);
  return (
    <div className="center">
      <div className="card login">
        <Brand />
        <h2>
          {t(
            "Zaloguj się do CRM",
            "Sign in to CRM",
            "Acceder al CRM",
            "Bei CRM anmelden",
            "Autentificare CRM",
          )}
        </h2>
        <div ref={ref} />
        {session.demo ? (
          <>
            {["radek", "anna", "julia"].map((u, i) => (
              <button
                className="btn"
                key={u}
                onClick={() => login(u + "@example.com")}
              >
                Demo · {roleName(t, ["admin", "staff", "client"][i])}
              </button>
            ))}
          </>
        ) : (
          <p>
            {session.googleId
              ? t(
                  "Dostęp tylko dla zaproszonych kont Google.",
                  "Invited Google accounts only.",
                  "Solo cuentas de Google invitadas.",
                  "Nur eingeladene Google-Konten.",
                  "Doar conturi Google invitate.",
                )
              : "ADMIN_EMAIL · GOOGLE_CLIENT_ID"}
          </p>
        )}
      </div>
    </div>
  );
}
type Modal =
  | { kind: "search" | "bell" | "settings" | "changelog" | "help" }
  | { kind: "user"; item?: Workspace["users"][number] }
  | { kind: "client"; item?: Client }
  | { kind: "task"; item?: Partial<Task> }
  | { kind: "doc" | "template"; item?: Doc };

function Root() {
  const [lang, setLang] = useState<Lang>(
    (localStorage.lang in languages ? localStorage.lang : "pl") as Lang,
  );
  const t = translate(lang);
  const [session, setSession] = useState<Session>(),
    [error, fail] = useState("");
  function handle(err: unknown) {
    if ((err as Error).message === "401") location.reload();
    else fail(message(t, err));
  }
  async function boot(auto = false) {
    try {
      const s = await api<Session>("session");
      if (auto && s.demo && !s.user && !localStorage.loggedOut) {
        await login("radek@example.com");
        return;
      }
      setSession(s);
    } catch (e) {
      handle(e);
    }
  }
  async function login(credential: string) {
    try {
      await api("login", { credential });
      localStorage.removeItem("loggedOut");
      await boot();
    } catch (e) {
      handle(e);
    }
  }
  useEffect(() => {
    boot(true);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
    localStorage.lang = lang;
  }, [lang]);
  if (!session) return <div className="center">{error || "…"}</div>;
  return (
    <>
      {session.user ? (
        <CRM {...{ session, user: session.user, lang, setLang, t }} />
      ) : (
        <Login {...{ session, login, t }} />
      )}
      {error && (
        <button className="toast error" onClick={() => fail("")}>
          {error} ×
        </button>
      )}
    </>
  );
}
function CRM({
  session,
  user,
  lang,
  setLang,
  t,
}: {
  session: Session;
  user: User;
  lang: Lang;
  setLang: (l: Lang) => void;
  t: T;
}) {
  const admin = user.role === "admin",
    external = user.role === "client";
  const [data, store] = useState<Workspace>(),
    [report, showReport] = useState<Report>();
  const shortcut = useRef<((e: KeyboardEvent) => void) | null>(null);
  const createItem = useRef<((kind: CreateKind) => void) | null>(null);
  const leaveOffer = useRef<(() => boolean) | null>(null);
  const companyKey = "crm.company." + user.email;
  // Folded sidebar groups, identified by their first page.
  const foldedKey = "crm.menu.folded." + user.email;
  const [folded, setFolded] = useState(() =>
    (localStorage.getItem(foldedKey) || "").split(",").filter(Boolean),
  );
  function toggleGroup(group: string) {
    const next = folded.includes(group)
      ? folded.filter((g) => g !== group)
      : [...folded, group];
    setFolded(next);
    localStorage.setItem(foldedKey, next.join(","));
  }
  const clearedKey = "crm.alerts.cleared." + user.email;
  const [cleared, setCleared] = useState(() =>
    (localStorage.getItem(clearedKey) || "").split(",").filter(Boolean),
  );
  const [boardClient, setBoardClient] = useState(0);
  const [gscMetrics, setGscMetrics] = useState([0, 1]);
  const [gaMetrics, setGaMetrics] = useState([4, 5]);
  const mineKey = "crm.mine." + user.email;
  const [meMode, setMeMode] = useState(
    () =>
      location.hash === "#board/mine" || localStorage.getItem(mineKey) === "1",
  );
  function toggleMe(value: boolean) {
    setMeMode(value);
    localStorage.setItem(mineKey, value ? "1" : "0");
  }
  const [selected, scope] = useState(
      () => localStorage.getItem(companyKey) || "",
    ),
    [days, period] = useState(30),
    [modal, show] = useState<Modal>(),
    [mobile, toggle] = useState(false),
    [portalMenu, setPortalMenu] = useState<HTMLElement | null>(null),
    [small, collapse] = useState(false);
  const [route, go] = useState(location.hash.slice(1) || "home"),
    [query, search] = useState("");
  const [notice, notify] = useState(""),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [version, reload] = useState(0);
  const [path, id, subview, portalStart] = route.split("/");
  const personal = !external && path === "home" && id !== "seo";
  const tab = external
    ? path === "client" &&
      ["activity", "content", "changes", "chat", "knowledge"].includes(subview)
      ? subview
      : ""
    : subview === "portal" ||
        subview === "tasks" ||
        subview === "content" ||
        subview === "urls" ||
        subview === "analytics" ||
        subview === "google" ||
        subview === "backlinks"
      ? subview
      : "";
  const page = external
    ? "client"
    : path === "access" && !admin
      ? "home"
      : [
            "home",
            "clients",
            "client",
            "board",
            "doc",
            "template",
            "access",
            "employees",
            "calendar",
            ...seoPages,
          ].includes(path)
        ? path
        : "home";
  const cid = external
    ? path === "client" && data?.clients.some((c) => c.id === Number(id))
      ? Number(id)
      : (data?.clients.find((c) => c.id === user.client)?.id ??
        data?.clients[0]?.id ??
        0)
    : page === "client"
      ? Number(id)
      : 0;
  const client = data?.clients.find((c) => c.id === cid);
  const section = page === "client" && !external ? "clients" : page;
  useEffect(() => {
    if (!external && page === "client" && data && !client) {
      api<Workspace>("workspace")
        .then((d) => {
          if (d.clients.some((c) => c.id === cid)) store(d);
          else navigate("clients");
        })
        .catch(handle);
    }
  }, [page, cid, !!data, !!client]);
  const companies = data?.companies ?? session.companies;
  const company =
    companies.length === 1
      ? companies[0]
      : companies.includes(selected)
        ? selected
        : "";
  const filter = page === "client" ? "" : company;
  const allCompanies = t(
    "Wszystkie firmy",
    "All companies",
    "Todas las empresas",
    "Alle Firmen",
    "Toate companiile",
  );
  const firmLabel = t("Firma", "Company", "Empresa", "Firma", "Companie");
  function switchCompany(next: string) {
    if (next !== company && leaveOffer.current && !leaveOffer.current()) return;
    if (next !== company) setBoardClient(0);
    scope(next);
    localStorage.setItem(companyKey, next);
    if (page === "client") navigate("clients");
  }
  const nav = [
    [
      "home",
      t("Przegląd", "Overview", "Resumen", "Übersicht", "Prezentare"),
      LayoutDashboard,
    ],
    [
      "clients",
      t("Klienci", "Clients", "Clientes", "Kunden", "Clienți"),
      UsersRound,
    ],
    [
      "board",
      t("Zadania", "Tasks", "Tareas", "Aufgaben", "Sarcini"),
      KanbanSquare,
    ],
    [
      "calendar",
      t("Kalendarz", "Calendar", "Calendario", "Kalender", "Calendar"),
      CalendarDays,
    ],
    [
      "doc",
      t(
        "Baza wiedzy",
        "Knowledge base",
        "Base de conocimiento",
        "Wissensdatenbank",
        "Bază de cunoștințe",
      ),
      BookOpen,
    ],
    [
      "template",
      t(
        "Szablony zadań",
        "Task templates",
        "Plantillas",
        "Vorlagen",
        "Șabloane",
      ),
      Files,
    ],
    [
      "employees",
      t("Pracownicy", "Employees", "Empleados", "Mitarbeiter", "Angajați"),
      ContactRound,
    ],
    [
      "content",
      t("Content", "Content", "Contenido", "Content", "Conținut"),
      FilePenLine,
    ],
    [
      "backlinks",
      t(
        "Linki zewnętrzne",
        "Link building",
        "Enlaces externos",
        "Linkaufbau",
        "Linkuri externe",
      ),
      Link2,
    ],
    [
      "tools",
      t(
        "SERP i frazy",
        "SERP & keywords",
        "SERP y palabras clave",
        "SERP & Keywords",
        "SERP și cuvinte cheie",
      ),
      Wrench,
    ],
    [
      "offers",
      t(
        "Generator ofert",
        "Proposal builder",
        "Generador de ofertas",
        "Angebotsgenerator",
        "Generator de oferte",
      ),
      FileSignature,
    ],
    [
      "access",
      t("Dostępy", "Access", "Accesos", "Zugänge", "Acces"),
      ShieldCheck,
    ],
    [
      "client",
      t(
        "Mój projekt",
        "My project",
        "Mi proyecto",
        "Mein Projekt",
        "Proiectul meu",
      ),
      LayoutDashboard,
    ],
  ] as const;
  const title = nav.find((n) => n[0] === page)?.[1];
  const labels = statusLabels(t);
  const newTask = t(
    "Nowe zadanie",
    "New task",
    "Nueva tarea",
    "Neue Aufgabe",
    "Sarcină nouă",
  );
  const settings = t(
    "Ustawienia",
    "Settings",
    "Ajustes",
    "Einstellungen",
    "Setări",
  );
  const find = t("Szukaj", "Search", "Buscar", "Suchen", "Caută");
  const bell = t(
    "Terminy zadań",
    "Task deadlines",
    "Plazos",
    "Fristen",
    "Termene",
  );
  const all = t(
    "Zobacz wszystkie",
    "View all",
    "Ver todo",
    "Alle anzeigen",
    "Vezi toate",
  );
  const addClient = t(
    "Dodaj klienta",
    "Add client",
    "Añadir cliente",
    "Kunde hinzufügen",
    "Adaugă client",
  );
  const edit = t("Edytuj", "Edit", "Editar", "Bearbeiten", "Editează");
  function open(m?: Modal) {
    fail("");
    show(m);
    search("");
    toggle(false);
  }
  function navigate(next: string) {
    open();
    // The rendered route lags behind quick successive shortcuts.
    if (location.hash.slice(1) !== next) location.hash = next;
    window.scrollTo(0, 0);
  }
  function handle(err: unknown) {
    if ((err as Error).message === "401") location.reload();
    else fail(message(t, err));
  }
  async function save(url: string, body?: unknown, method?: string) {
    if (busy) return;
    wait(true);
    fail("");
    try {
      const result = await api<number>(url, body, method);
      if (url === "logout") {
        localStorage.loggedOut = "1";
        history.replaceState(null, "", location.pathname);
        location.reload();
        return;
      }
      open();
      reload((v) => v + 1);
      if (url === "clients") {
        if (company) switchCompany((body as Client).company);
        navigate("client/" + result);
      }
      if (url === "pages" && method !== "DELETE")
        navigate((body as Doc).kind + "/" + result);
      notify(t("Zapisano", "Saved", "Guardado", "Gespeichert", "Salvat"));
    } catch (e) {
      handle(e);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => notify(""), 2200);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    const hash = () => {
      if (
        location.hash !== "#offers" &&
        leaveOffer.current &&
        !leaveOffer.current()
      ) {
        history.replaceState(null, "", "#offers");
        return;
      }
      go(location.hash.slice(1) || "home");
      open();
      window.scrollTo(0, 0);
    };
    function key(e: KeyboardEvent) {
      if (
        !external &&
        (e.ctrlKey || e.metaKey) &&
        e.key.toLowerCase() === "k"
      ) {
        e.preventDefault();
        open({ kind: "search" });
      }
      if (e.key === "Escape") toggle(false);
      shortcut.current?.(e);
    }
    window.addEventListener("keydown", key);
    window.addEventListener("hashchange", hash);
    const lenis = matchMedia("(prefers-reduced-motion: reduce)").matches
      ? null
      : new Lenis({
          autoRaf: true,
          lerp: 0.22,
          allowNestedScroll: true,
          prevent: (node) => !!node.closest("dialog,aside,.board,textarea"),
        });
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("hashchange", hash);
      lenis?.destroy();
    };
  }, []);
  useEffect(() => {
    let current = true;
    api<Workspace>("workspace")
      .then((d) => current && store(d))
      .catch(handle);
    return () => {
      current = false;
    };
  }, [version]);
  useEffect(() => {
    let current = true;
    if (
      !personal &&
      ["client", "home"].includes(page) &&
      (!external || (cid && !tab))
    ) {
      showReport(undefined);
      api<Report>(
        "report?days=" +
          days +
          "&company=" +
          encodeURIComponent(filter) +
          (cid ? "&cid=" + cid : ""),
      )
        .then((d) => current && showReport(d))
        .catch(handle);
    }
    return () => {
      current = false;
    };
  }, [filter, cid, days, version, page, personal, external && tab]);
  useEffect(() => {
    if (!data || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        page === "board" ? "main .column" : "main .card",
        { opacity: 0.6, y: 9 },
        {
          opacity: 1,
          y: 0,
          duration: 0.36,
          ease: "power2.out",
          stagger: 0.032,
          clearProps: "transform,opacity",
        },
      );
    });
    return () => ctx.revert();
  }, [route, !!data, !!report]);
  if (!data)
    return (
      <div className="center">{error || (external ? "…" : <Brand />)}</div>
    );
  const projects = data.clients.filter((c) => !filter || c.company === filter);
  const ids = new Set(projects.map((c) => c.id));
  const selectedClient =
    page === "board" && ids.has(boardClient) ? boardClient : 0;
  const tasks = data.tasks.filter((k) =>
    cid ? k.client === cid : ids.has(k.client),
  );
  const mine = tasks.filter(
    (k) => !isDone(k.status) && (external || k.owner === user.email),
  );
  // A cleared reminder returns when the deadline arrives or is changed.
  const alertId = (k: Task) =>
    [k.id, k.due, k.due <= iso() ? "due" : "soon"].join(":");
  const alerts = mine.filter((k) => !cleared.includes(alertId(k)));
  const due = alerts.filter((k) => k.due <= iso());
  function clearAlerts() {
    const known = new Set(data!.tasks.map(alertId));
    const next = [
      ...cleared.filter((a) => known.has(a)),
      ...alerts.map(alertId),
    ];
    setCleared(next);
    localStorage.setItem(clearedKey, next.join(","));
  }
  const project = (id: number) => data.clients.find((c) => c.id === id)!;
  const openTask = (item?: Partial<Task>) => open({ kind: "task", item });
  const taskRows = (items: Task[]) =>
    items.length ? (
      items.map((k) => (
        <div key={k.id} className="taskRow row">
          {!external && (
            <button
              className="plain"
              aria-label={labels[completedStatus]}
              disabled={isDone(k.status)}
              onClick={() => save("tasks", { ...k, status: completedStatus })}
            >
              {isDone(k.status) ? <CheckSquare /> : <Square />}
            </button>
          )}
          <button className="left grow" onClick={() => openTask(k)}>
            <strong>{k.title}</strong>
            <small>{project(k.client)?.name}</small>
          </button>
          <small className={k.due <= iso() ? "due" : ""}>
            {k.due === iso()
              ? t("Dzisiaj", "Today", "Hoy", "Heute", "Azi")
              : k.due === shift(iso(), 1)
                ? t("Jutro", "Tomorrow", "Mañana", "Morgen", "Mâine")
                : dayLabel(k.due, lang)}
          </small>
        </div>
      ))
    ) : (
      <p className="empty">
        {t(
          "Brak zadań",
          "No tasks",
          "Sin tareas",
          "Keine Aufgaben",
          "Nicio sarcină",
        )}
      </p>
    );
  const menuTitle = t(
    "Menu główne",
    "Main menu",
    "Menú principal",
    "Hauptmenü",
    "Meniu principal",
  );
  const groups = [
    [menuTitle, ["home", "clients", "board", "calendar"]],
    [
      t(
        "Narzędzia SEO",
        "SEO tools",
        "Herramientas SEO",
        "SEO-Tools",
        "Instrumente SEO",
      ),
      ["content", "backlinks", "tools"],
    ],
    [
      t(
        "Narzędzia firmowe",
        "Business tools",
        "Herramientas de empresa",
        "Firmentools",
        "Instrumente firmă",
      ),
      ["offers", "template"],
    ],
    [t("Zespół", "Team", "Equipo", "Team", "Echipă"), ["doc", "employees"]],
  ] as const;
  const domainsTitle = t("Domeny", "Domains", "Dominios", "Domains", "Domenii");
  const menu = nav.filter(([key]) =>
    external
      ? key === "client"
      : key !== "client" && (admin || key !== "access"),
  );
  const navLink = ([key, text, Icon]: (typeof nav)[number]) => (
    <button
      key={key}
      title={text}
      className={section === key ? "active" : ""}
      onClick={() => navigate(key)}
    >
      <Icon />
      <span>{text}</span>
      {key === "board" && !!mine.length && <em>{mine.length}</em>}
    </button>
  );
  shortcut.current = (e) => {
    if (external || modal || e.repeat || e.ctrlKey || e.metaKey) return;
    if (isTyping(e.target) || document.querySelector("dialog[open]")) return;
    if (!e.altKey) {
      if (e.key === "?") open({ kind: "help" });
      return;
    }
    if (e.shiftKey) return;
    const next = menu.find(([key]) => key === pageKeys[e.code])?.[0];
    if (next) navigate(next);
    else if (e.code === "KeyB") collapse(!small);
    else if (createKeys[e.code]) createItem.current?.(createKeys[e.code]);
    else return;
    e.preventDefault();
  };
  const actions = { t, lang, save, busy, data, user };
  const position = data.users.find((u) => u.email === user.email)?.position;
  const seoProps = {
    t,
    lang,
    projects,
    company: filter,
    companies,
    switchCompany,
    allCompanies,
    navigate,
  };
  const today = new Date().toLocaleDateString(lang, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const charts =
    report && report.totals.every((row) => row.client === cid) ? (
      <>
        <SourceChart
          source="gsc"
          active={gscMetrics}
          setActive={setGscMetrics}
          {...{ report, t, lang, days }}
        />
        <SourceChart
          source="ga"
          active={gaMetrics}
          setActive={setGaMetrics}
          {...{ report, t, lang, days }}
        />
      </>
    ) : (
      <div className="loading" />
    );
  const showTask = page === "board" || page === "home" || page === "client";
  const matches = (s: string) => s.toLowerCase().includes(query.toLowerCase());
  return (
    <TimeProvider {...{ t, lang, external, version }} onError={handle}>
      <div
        className={
          "app " + (mobile ? "mobile " : "") + (small ? "compact" : "")
        }
      >
        {mobile && (
          <button
            aria-label="×"
            className="veil"
            onClick={() => toggle(false)}
          />
        )}
        <aside>
          <div className="split">
            <button
              onClick={() => navigate(external ? "client/" + cid : "home")}
            >
              {external && client ? (
                <CompanyLogo company={client.company} />
              ) : (
                <Brand />
              )}
            </button>
            <button
              className="plain collapse"
              onClick={() => collapse(!small)}
              aria-label="Sidebar"
            >
              {small ? <PanelLeftOpen /> : <PanelLeftClose />}
            </button>
          </div>

          <div className="sidebar-links">
            {external ? (
              <>
                <nav aria-label={domainsTitle}>
                  <h4>{domainsTitle}</h4>
                  {data.clients.map((site) => (
                    <button
                      key={site.id}
                      title={site.domain || site.name}
                      className={
                        "domain-nav " + (site.id === cid ? "active" : "")
                      }
                      aria-current={site.id === cid ? "page" : undefined}
                      onClick={() =>
                        navigate("client/" + site.id + (tab ? "/" + tab : ""))
                      }
                    >
                      <Globe />
                      <span>{site.domain || site.name}</span>
                    </button>
                  ))}
                </nav>
                <nav className="portal-nav" aria-label={menuTitle}>
                  <h4>{menuTitle}</h4>
                  <div ref={setPortalMenu} />
                </nav>
                <nav className="foot">
                  <button
                    title={settings}
                    onClick={() => open({ kind: "settings" })}
                  >
                    <Settings2 />
                    <span>{settings}</span>
                  </button>
                </nav>
              </>
            ) : (
              groups.map(([name, keys]) => (
                <nav
                  className={
                    "nav-group" + (folded.includes(keys[0]) ? " folded" : "")
                  }
                  key={keys[0]}
                  aria-label={name}
                >
                  <h4>
                    {keys[0] === "home" ? (
                      name
                    ) : (
                      <button
                        aria-expanded={!folded.includes(keys[0])}
                        onClick={() => toggleGroup(keys[0])}
                      >
                        {name}
                        <ChevronDown />
                      </button>
                    )}
                  </h4>
                  {menu
                    .filter(([key]) =>
                      (keys as readonly string[]).includes(key),
                    )
                    .sort(
                      (a, b) =>
                        (keys as readonly string[]).indexOf(a[0]) -
                        (keys as readonly string[]).indexOf(b[0]),
                    )
                    .map(navLink)}
                </nav>
              ))
            )}
          </div>
          {!external && (
            <div className="side-foot">
              <button
                title={settings}
                aria-label={settings}
                onClick={() => open({ kind: "settings" })}
              >
                <Settings2 />
              </button>
              {menu.filter(([key]) => key === "access").map(navLink)}
              <button
                title={helpTitle(t)}
                aria-label={helpTitle(t)}
                onClick={() => open({ kind: "help" })}
              >
                <CircleHelp />
              </button>
              <VersionButton
                t={t}
                email={user.email}
                open={() => open({ kind: "changelog" })}
              />
            </div>
          )}
        </aside>
        <div className="navbar" role="toolbar" aria-label="CRM">
          <button
            className="mini"
            onClick={() => toggle(true)}
            aria-label="Menu"
          >
            <Menu size={21} />
          </button>
          {!external && (
            <CompanySwitch
              companies={companies}
              company={company}
              allCompanies={allCompanies}
              label={firmLabel}
              onChange={switchCompany}
            />
          )}
          {external ? (
            <span className="row portal-name">
              <Globe size={17} />
              {client?.domain}
            </span>
          ) : (
            <>
              <button
                className="search"
                aria-label={find}
                onClick={() => open({ kind: "search" })}
              >
                <Search size={17} />
                <span>{find}...</span>
                <kbd>{searchShortcut}</kbd>
              </button>
              <ActiveTimer tasks={data.tasks} open={openTask} />
              <Hub
                {...{ session, projects, openTask, navigate, t, lang }}
                create={createItem}
                cid={cid || selectedClient}
                addClient={() => open({ kind: "client" })}
              />
              <button
                className="circle bell"
                onClick={() => open({ kind: "bell" })}
                aria-label={bell}
              >
                <Bell size={19} />
                {!!due.length && <i />}
              </button>
            </>
          )}

          <button
            className="user"
            aria-label={user.name + " · " + settings}
            onClick={() => open({ kind: "settings" })}
          >
            {session.demo && admin ? (
              <img src="/radek.webp" />
            ) : (
              <i>{user.name[0]}</i>
            )}
            <span>
              {user.name}
              <small>
                {position && user.role === "staff"
                  ? positionNames(t)[position]
                  : roleName(t, user.role)}
                {session.demo ? " · Demo" : ""}
              </small>
            </span>
            <ChevronsUpDown />
          </button>
        </div>
        <main>
          {page === "calendar" ? (
            <Calendar
              key={id}
              {...{ projects, session, tasks, openTask }}
              initial={id || ""}
            />
          ) : page === "employees" ? (
            <Employees
              {...{ t, lang, projects, tasks, navigate, openTask, newTask }}
              title={title!}
              company={filter}
              users={data.users}
              me={user.email}
              edit={admin ? (item) => open({ kind: "user", item }) : undefined}
            />
          ) : page === "offers" ? (
            <Offers
              key={filter}
              {...{ t, lang, projects, companies, leaveOffer }}
              company={filter}
              author={user.name}
            />
          ) : page === "tools" ? (
            <SeoTools key={filter} {...seoProps} />
          ) : page === "content" || page === "backlinks" ? (
            <SeoList key={page + filter} {...seoProps} kind={page} />
          ) : (
            <header>
              <div>
                {page === "client" && !external && (
                  <button
                    className="row back"
                    onClick={() => navigate("clients")}
                  >
                    <ArrowLeft size={15} />
                    {nav[1][1]}
                  </button>
                )}
                <h1>
                  {page === "home" ? (
                    <>
                      {t("Dzień dobry", "Hello", "Hola", "Hallo", "Bună")},{" "}
                      {user.name.split(" ")[0]}
                      <svg className="rays" viewBox="0 0 28 26">
                        <path
                          d="M4 13L7 3M12 17L22 7M16 24L26 22"
                          fill="none"
                          stroke="#3848ed"
                          strokeLinecap="round"
                          strokeWidth="3.5"
                        />
                      </svg>
                    </>
                  ) : (
                    client?.name || title
                  )}
                </h1>
                {page === "home" && <small className="date">{today}</small>}
                {client && <small>{client.domain}</small>}
              </div>
              <div className="actions row">
                {page === "home" && (
                  <button
                    className="btn"
                    onClick={() => navigate(personal ? "home/seo" : "home")}
                  >
                    {personal
                      ? t(
                          "Wyniki SEO",
                          "SEO results",
                          "Resultados SEO",
                          "SEO-Ergebnisse",
                          "Rezultate SEO",
                        )
                      : t(
                          "Mój dzień",
                          "My day",
                          "Mi día",
                          "Mein Tag",
                          "Ziua mea",
                        )}
                  </button>
                )}
                {!personal &&
                  ["home", "client"].includes(page) &&
                  !(client && tab) && (
                    <label className="select range">
                      <CalendarDays size={17} />
                      {t(
                        "Ostatnie",
                        "Last",
                        "Últimos",
                        "Letzte",
                        "Ultimele",
                      )}{" "}
                      {days} {t("dni", "days", "días", "Tage", "zile")}
                      <ChevronDown size={16} />
                      <select
                        aria-label="Days"
                        value={days}
                        onChange={(e) => period(+e.target.value)}
                      >
                        {[7, 30, 90].map((d) => (
                          <option key={d} value={d}>
                            {d} {t("dni", "days", "días", "Tage", "zile")}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                {client && !external && (
                  <button
                    className="circle"
                    aria-label={edit}
                    title={edit}
                    onClick={() => open({ kind: "client", item: client })}
                  >
                    <Pencil size={17} />
                  </button>
                )}
                {!external && (
                  <button
                    className="btn primary"
                    onClick={() =>
                      showTask && projects.length
                        ? openTask({
                            client: cid || selectedClient || projects[0]?.id,
                            status:
                              page === "board" && id && /^[0-6]$/.test(id)
                                ? Number(id)
                                : 0,
                          })
                        : open({
                            kind:
                              showTask || page === "clients"
                                ? "client"
                                : page === "access"
                                  ? "user"
                                  : page === "doc"
                                    ? "doc"
                                    : "template",
                          })
                    }
                  >
                    <Plus size={19} />
                    {showTask && projects.length
                      ? newTask
                      : showTask || page === "clients"
                        ? addClient
                        : page === "access"
                          ? t(
                              "Nadaj dostęp",
                              "Grant access",
                              "Dar acceso",
                              "Zugriff geben",
                              "Acordă acces",
                            )
                          : page === "doc"
                            ? t(
                                "Nowa strona",
                                "New page",
                                "Nueva página",
                                "Neue Seite",
                                "Pagină nouă",
                              )
                            : t(
                                "Nowy szablon",
                                "New template",
                                "Nueva plantilla",
                                "Neue Vorlage",
                                "Șablon nou",
                              )}
                  </button>
                )}
              </div>
            </header>
          )}

          {client && !external && <SiteStack client={client} t={t} />}
          {client && !external && (
            <ClientTabs
              t={t}
              tab={tab}
              taskCount={tasks.length}
              change={(s) =>
                navigate("client/" + client.id + (s ? "/" + s : ""))
              }
            />
          )}
          {personal ? (
            <Overview
              key={filter}
              {...{
                t,
                lang,
                projects,
                tasks,
                navigate,
                openTask,
                session,
                version,
              }}
              company={filter}
              email={user.email}
              board={() => {
                toggleMe(true);
                navigate("board");
              }}
            />
          ) : client && (external || tab === "portal") ? (
            <Portal
              key={client.id + "-" + portalStart}
              start={portalStart}
              {...{ client, t, lang, external, tab, portalMenu }}
              change={(s) => navigate("client/" + cid + (s ? "/" + s : ""))}
            >
              {charts}
            </Portal>
          ) : client && tab === "tasks" ? (
            <ClientTasks
              key={client.id}
              {...{ tasks, t, lang, openTask }}
              users={data.users}
            />
          ) : client && tab === "backlinks" ? (
            <SeoList
              key={"links-" + client.id}
              {...seoProps}
              kind="backlinks"
              scoped={client}
            />
          ) : client && tab === "google" && !external ? (
            <GoogleTools key={client.id} {...{ client, session, openTask }} />
          ) : client && tab === "analytics" ? (
            <Analytics key={client.id} {...{ t, client, lang }} />
          ) : client && (tab === "content" || tab === "urls") ? (
            <Records
              key={client.id + tab}
              {...{ client, t, lang, readOnly: external }}
              kind={tab}
            />
          ) : (
            (page === "home" || client) && (
              <div className={"dashboard" + (client ? " client-overview" : "")}>
                {client ? (
                  <>
                    <div className="client-reports">{charts}</div>
                    <Reports
                      key={"reports-" + client.id}
                      {...{ client, t, lang, readOnly: external }}
                    />
                    <Shortcuts
                      key={client.id}
                      {...{ client, t, lang, readOnly: external }}
                    />
                  </>
                ) : report ? (
                  <Trend {...{ report, t, lang, days }} />
                ) : (
                  <div className="loading" />
                )}
                <Donut
                  tasks={tasks}
                  t={t}
                  open={
                    client
                      ? undefined
                      : (status) =>
                          navigate(
                            "board" +
                              (status === undefined ? "" : "/" + status),
                          )
                  }
                />
                {client ? (
                  <CustomerDetails
                    {...actions}
                    {...{ client, tasks, openTask }}
                    sync={admin && !session.demo && !!(client.gsc || client.ga)}
                  />
                ) : (
                  <>
                    <ClientTable
                      {...{ t, lang, projects, tasks, report, navigate }}
                      short
                    />
                    <section className="card my">
                      <div className="split">
                        <h2>
                          {t(
                            "Moje zadania",
                            "My tasks",
                            "Mis tareas",
                            "Meine Aufgaben",
                            "Sarcinile mele",
                          )}
                        </h2>
                        <button
                          className="link"
                          onClick={() => {
                            toggleMe(true);
                            navigate("board");
                          }}
                        >
                          {all}
                          <ArrowRight size={15} />
                        </button>
                      </div>
                      {taskRows(mine.slice(0, 5))}
                    </section>
                  </>
                )}
              </div>
            )
          )}
          {page === "clients" && (
            <ClientList
              {...{ t, lang, projects, tasks, navigate }}
              users={data.users}
            />
          )}
          {page === "board" && (
            <Board
              client={selectedClient}
              selectClient={setBoardClient}
              {...actions}
              {...{ tasks, projects, navigate, openTask }}
              {...{
                company,
                switchCompany,
                allCompanies,
                companies,
                meMode,
                toggleMe,
              }}
              key={company}
              mode={id}
            />
          )}
          {(page === "doc" || page === "template") && (
            <Library
              {...actions}
              {...{ navigate, openTask }}
              kind={page}
              id={+id}
              edit={(item) => open({ kind: page, item })}
            />
          )}
          {page === "access" && admin && (
            <Access
              {...actions}
              edit={(item) => open({ kind: "user", item })}
            />
          )}
        </main>
        {modal && (
          <Dialog close={() => open()}>
            {modal.kind === "changelog" && (
              <Changelog {...{ t, lang, external }} />
            )}
            {modal.kind === "help" && (
              <Help
                t={t}
                pages={[
                  ...groups.flatMap(([, keys]) => keys),
                  "access",
                ].flatMap((key) =>
                  menu
                    .filter((n) => n[0] === key)
                    .map((n) => [n[0], n[1]] as const),
                )}
                openLibrary={() => navigate("doc")}
              />
            )}
            {modal.kind === "settings" && (
              <>
                <h2>{settings}</h2>
                <p>{user.email}</p>
                <label>
                  <Globe size={16} />{" "}
                  {t("Język", "Language", "Idioma", "Sprache", "Limbă")}
                  <select
                    value={lang}
                    onChange={(e) => setLang(e.target.value as Lang)}
                  >
                    {Object.entries(languages).map(([v, n]) => (
                      <option key={v} value={v}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
                <button className="btn" onClick={() => save("logout", {})}>
                  <LogOut size={17} />
                  {t(
                    "Wyloguj się",
                    "Log out",
                    "Salir",
                    "Abmelden",
                    "Deconectare",
                  )}
                </button>
              </>
            )}
            {modal.kind === "search" && (
              <>
                <h2>{find}</h2>
                <input
                  data-autofocus
                  placeholder={find + "…"}
                  value={query}
                  onChange={(e) => search(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && query.trim())
                      e.currentTarget
                        .closest(".dialog")
                        ?.querySelector<HTMLElement>(".result, .taskRow .left")
                        ?.click();
                  }}
                />
                {menu
                  .filter((n) => matches(n[1]))
                  .map(([k, n, Icon]) => (
                    <button
                      className="result"
                      key={k}
                      onClick={() => navigate(k)}
                    >
                      <Icon />
                      {n}
                    </button>
                  ))}
                {projects
                  .filter((c) => matches(c.name + " " + c.domain))
                  .map((c) => (
                    <button
                      className="result"
                      key={c.id}
                      onClick={() => navigate("client/" + c.id)}
                    >
                      <UsersRound />
                      {c.name}
                    </button>
                  ))}
                {data.pages
                  .filter((d) => matches(d.title + " " + d.body))
                  .map((d) => (
                    <button
                      className="result"
                      key={d.id}
                      onClick={() => navigate(d.kind + "/" + d.id)}
                    >
                      <BookOpen />
                      {d.title}
                    </button>
                  ))}
                {taskRows(tasks.filter((k) => matches(k.title)).slice(0, 40))}
              </>
            )}
            {modal.kind === "bell" && (
              <>
                <h2>{bell}</h2>
                {alerts.length ? (
                  <>
                    <button className="btn clear-alerts" onClick={clearAlerts}>
                      <BellOff size={16} />
                      {t(
                        "Wyczyść powiadomienia",
                        "Clear notifications",
                        "Borrar notificaciones",
                        "Benachrichtigungen löschen",
                        "Șterge notificările",
                      )}
                    </button>
                    {taskRows(alerts.slice(0, 15))}
                  </>
                ) : (
                  <p className="empty">
                    {t(
                      "Brak powiadomień",
                      "No notifications",
                      "Sin notificaciones",
                      "Keine Benachrichtigungen",
                      "Nicio notificare",
                    )}
                  </p>
                )}
              </>
            )}
            {modal.kind === "user" && (
              <AccessForm
                {...actions}
                item={modal.item}
                employeeCompany={page === "employees" ? filter : undefined}
              />
            )}
            {modal.kind === "client" && (
              <ClientForm
                {...actions}
                companies={companies}
                demo={session.demo}
                company={company}
                item={modal.item}
              />
            )}
            {modal.kind === "task" && (
              <TaskForm
                key={modal.item?.id ?? "new"}
                {...actions}
                data={{
                  ...data,
                  clients:
                    modal.item?.client && !ids.has(modal.item.client)
                      ? data.clients
                      : projects,
                }}
                item={modal.item}
              />
            )}
            {(modal.kind === "doc" || modal.kind === "template") && (
              <DocForm {...actions} kind={modal.kind} item={modal.item} />
            )}
            {error && <p className="error">{error}</p>}
          </Dialog>
        )}
        {!modal && error && (
          <button className="toast error" onClick={() => fail("")}>
            {error} ×
          </button>
        )}
        {notice && (
          <div className="toast">
            <CircleCheck size={18} />
            {notice}
          </div>
        )}
        {busy && (
          <div className="saving">
            <RefreshCw />
          </div>
        )}
      </div>
    </TimeProvider>
  );
}
createRoot(document.getElementById("root")!).render(<Root />);
