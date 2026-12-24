import { Chat } from "./Chat";
import { CompanyTabs, type CompanyTabsProps } from "./CompanySwitch";
import { useEffect, useState, useRef } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ChevronRight,
  ChevronLeft,
  CircleCheck,
  CircleDashed,
  Circle,
  FileText,
  Folder,
  Leaf,
  Plus,
  RefreshCw,
  Pencil,
  Mountain,
  UserRoundCheck,
  PanelsTopLeft,
  CodeXml,
  ShoppingBag,
  ChartColumn,
  Database,
  Server,
  Tags,
  Dumbbell,
  Sun,
  Box,
  Mail,
} from "lucide-react";
import {
  roleName,
  positionLabel,
  positionNames,
  noPosition,
  type T,
  type Task,
  type Workspace,
  type Client,
  type Report,
  type Lang,
  type Doc,
  fmt,
  colors,
  statusLabels,
  taskCategories,
  iso,
  monthLabel,
  taskOrder,
  isDone,
  dayLabel,
  api,
  languages,
  message,
} from "./model";
import { Article, type Actions, Remove } from "./forms";
import { TaskTime } from "./tracking";
import { CompanyLogo } from "./Brand";

function shortName(name: string) {
  const [first, ...rest] = name.trim().split(/\s+/);
  return rest.length ? first[0] + ". " + rest.join(" ") : first;
}

export function Logo({ id }: { id: number }) {
  const i = (id - 1) % 5,
    Icon = [Mountain, Dumbbell, Leaf, Sun, Box][i];
  return (
    <i
      className="logo"
      style={{
        background: ["#17233b", "#ff6845", "#119971", "#9768ef", "#3872f1"][i],
      }}
    >
      <Icon size={18} />
    </i>
  );
}
const empty = (t: T) =>
  t(
    "Brak wyników",
    "No results",
    "Sin resultados",
    "Keine Ergebnisse",
    "Nu există rezultate",
  );
type ProjectList = {
  t: T;
  lang: Lang;
  projects: Client[];
  tasks: Task[];
  report?: Report;
  navigate: (s: string) => void;
  short?: boolean;
};
export function ClientTable({
  t,
  lang,
  projects,
  tasks,
  report,
  navigate,
  short,
}: ProjectList) {
  const [query, set] = useState("");
  const stats = new Map(report?.totals.map((r) => [r.client, r]));
  const filtered = projects.filter((c) =>
    (c.name + " " + c.domain + " " + c.company)
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  return (
    <section className="card clients">
      <div className="split">
        <h2>
          {t("Klienci", "Clients", "Clientes", "Kunden", "Clienți")}{" "}
          <em>{projects.length}</em>
        </h2>
        {short ? (
          <button className="link" onClick={() => navigate("clients")}>
            {t(
              "Zobacz wszystkich",
              "View all",
              "Ver todos",
              "Alle anzeigen",
              "Vezi toți",
            )}
            <ArrowRight size={15} />
          </button>
        ) : (
          <input
            className="lookup"
            value={query}
            onChange={(e) => set(e.target.value)}
            placeholder={t("Szukaj", "Search", "Buscar", "Suchen", "Caută")}
          />
        )}
      </div>
      <div className="table">
        <div className="thead tr">
          <span>{t("Klient", "Client", "Cliente", "Kunde", "Client")}</span>
          <span>{t("Firma", "Company", "Empresa", "Firma", "Companie")}</span>
          <span>{t("Kliknięcia", "Clicks", "Clics", "Klicks", "Clicuri")}</span>
          <span>{t("Zadania", "Tasks", "Tareas", "Aufgaben", "Sarcini")}</span>
          <i />
        </div>
        {filtered.slice(0, short ? 5 : undefined).map((c) => {
          const work = tasks.filter((k) => k.client === c.id),
            done = work.filter((k) => isDone(k.status)).length;
          return (
            <button
              key={c.id}
              className="tr"
              onClick={() => navigate("client/" + c.id)}
            >
              <div className="row">
                <Logo id={c.id} />
                <div className="left">
                  <strong>{c.name}</strong>
                  <small>{c.domain}</small>
                </div>
              </div>
              <span className="client-company">
                <CompanyLogo compact company={c.company} />
                <span>{c.company}</span>
              </span>
              <strong>
                {stats.has(c.id) ? fmt(stats.get(c.id)!.clicks, lang) : "—"}
              </strong>
              <span className="progress">
                <b>
                  <i
                    style={{ width: (done / (work.length || 1)) * 100 + "%" }}
                  />
                </b>
                {done}/{work.length}
              </span>
              <ChevronRight size={16} />
            </button>
          );
        })}
        {!filtered.length && <p className="empty">{empty(t)}</p>}
      </div>
    </section>
  );
}
export function Board({
  t,
  lang,
  data,
  tasks,
  projects,
  mode,
  company,
  companies,
  switchCompany,
  allCompanies,
  client,
  selectClient,
  meMode: mine,
  toggleMe,
  save,
  openTask,
  user,
  navigate,
}: Actions &
  CompanyTabsProps & {
    tasks: Task[];
    projects: Client[];
    mode?: string;
    client: number;
    selectClient: (id: number) => void;
    meMode: boolean;
    toggleMe: (value: boolean) => void;
    navigate: (s: string) => void;
    openTask: (k: Partial<Task>) => void;
  }) {
  const [focus, over] = useState(-1);
  const labels = statusLabels(t),
    all = t(
      "Wszyscy klienci",
      "All clients",
      "Todos los clientes",
      "Alle Kunden",
      "Toți clienții",
    );
  const filtered = tasks.filter(
    (k) =>
      (!client || client === k.client) && (!mine || k.owner === user.email),
  );
  const single = !!mode && taskOrder.some((id) => String(id) === mode);
  const board = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  const addLabel = t(
    "Dodaj zadanie",
    "Add task",
    "Añadir tarea",
    "Aufgabe hinzufügen",
    "Adaugă sarcină",
  );
  function measure() {
    const el = board.current;
    if (!el) return;
    const start = el.scrollLeft < 2,
      end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 2;
    setEdges((old) =>
      old.start === start && old.end === end ? old : { start, end },
    );
  }
  useEffect(() => {
    const el = board.current!;
    const resize = new ResizeObserver(measure);
    resize.observe(el);
    measure();
    return () => resize.disconnect();
  }, [single]);
  function move(direction: number) {
    const el = board.current!;
    const col = el.querySelector<HTMLElement>(".column")!;
    el.scrollBy({
      left:
        direction *
        (col.offsetWidth + parseFloat(getComputedStyle(el).columnGap)),
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  const projectsById = new Map(projects.map((c) => [c.id, c]));
  const owners = new Map(data.users.map((u) => [u.email, u.name]));
  return (
    <>
      <div className="row filters">
        <CompanyTabs {...{ companies, company, allCompanies, switchCompany }} />
        <select
          aria-label={all}
          onChange={(e) => selectClient(+e.target.value)}
          value={client}
        >
          <option value={0}>{all}</option>
          {projects.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <button
          className="btn me-mode"
          aria-pressed={mine}
          onClick={() => toggleMe(!mine)}
        >
          <UserRoundCheck size={17} />
          {t(
            "Tylko moje",
            "Only mine",
            "Solo mías",
            "Nur meine",
            "Doar ale mele",
          )}
        </button>
        {!single && !(edges.start && edges.end) && (
          <div className="board-arrows row">
            <button
              className="circle"
              disabled={edges.start}
              aria-label={t(
                "Poprzednia kolumna",
                "Previous column",
                "Columna anterior",
                "Vorherige Spalte",
                "Coloana anterioară",
              )}
              onClick={() => move(-1)}
            >
              <ChevronLeft size={17} />
            </button>
            <button
              className="circle"
              disabled={edges.end}
              aria-label={t(
                "Następna kolumna",
                "Next column",
                "Siguiente columna",
                "Nächste Spalte",
                "Coloana următoare",
              )}
              onClick={() => move(1)}
            >
              <ChevronRight size={17} />
            </button>
          </div>
        )}
        {single && (
          <button className="link" onClick={() => navigate("board")}>
            {t(
              "Wszystkie statusy",
              "All statuses",
              "Todos los estados",
              "Alle Status",
              "Toate stările",
            )}{" "}
            <ArrowRight size={16} />
          </button>
        )}
      </div>
      <div
        className={"board " + (single ? "single" : "")}
        ref={board}
        onScroll={measure}
        data-lenis-prevent
        onDragOver={(e) => {
          if (single) return;
          const el = e.currentTarget,
            rect = el.getBoundingClientRect();
          if (e.clientX < rect.left + 38) el.scrollLeft -= 22;
          else if (e.clientX > rect.right - 38) el.scrollLeft += 22;
        }}
      >
        {taskOrder.map((i) => {
          if (single && i !== Number(mode)) return null;
          const label = labels[i];
          const StatusIcon = isDone(i)
            ? CircleCheck
            : i === 0
              ? CircleDashed
              : Circle;
          const add = () =>
            openTask({ client: client || projects[0]?.id, status: i });
          const cards = filtered.filter((k) => k.status === i);
          return (
            <div
              key={i}
              className={"column " + (focus === i ? "over" : "")}
              data-status={i}
              aria-label={label}
              role="group"
              style={{ "--stage": colors[i] } as React.CSSProperties}
              onDragOver={(e) => {
                e.preventDefault();
                over(i);
              }}
              onDrop={(e) => {
                e.preventDefault();
                over(-1);
                const k = filtered.find(
                  (k) => k.id === +e.dataTransfer.getData("text/plain"),
                );
                if (k && k.status !== i) save("tasks", { ...k, status: i });
              }}
            >
              <div className="split column-heading">
                <div className="row">
                  <strong>
                    <StatusIcon size={13} />
                    {label}
                  </strong>
                  <em>{cards.length}</em>
                </div>
                {!!cards.length && (
                  <button
                    className="plain"
                    disabled={!projects.length}
                    aria-label={addLabel + " · " + label}
                    onClick={add}
                  >
                    <Plus size={17} />
                  </button>
                )}
              </div>
              <div className="column-tasks">
                {cards.map((k) => {
                  const project = projectsById.get(k.client);
                  const owner = owners.get(k.owner) || k.owner;
                  return (
                    <div
                      draggable
                      onDragEnd={() => over(-1)}
                      onDragStart={(e) =>
                        e.dataTransfer.setData("text/plain", String(k.id))
                      }
                      className="card ticket"
                      key={k.id}
                    >
                      <button
                        className="ticket-open"
                        onClick={() => openTask(k)}
                      >
                        <small className="row">
                          <Logo id={k.client} />
                          {project?.name}
                          {project && <CompanyLogo company={project.company} />}
                        </small>
                        <strong>{k.title}</strong>
                        {!!k.totalChecks && (
                          <small className="row check-count">
                            <CircleCheck size={14} />
                            {k.doneChecks}/{k.totalChecks}
                            <progress
                              value={k.doneChecks}
                              max={k.totalChecks}
                            />
                          </small>
                        )}
                      </button>
                      <div className="ticket-meta">
                        <time dateTime={k.due} title={k.due}>
                          <CalendarDays size={14} aria-hidden="true" />
                          {dayLabel(k.due, lang)}
                        </time>
                        <span className="ticket-owner" title={owner}>
                          {shortName(owner)}
                        </span>
                        <TaskTime id={k.id} />
                      </div>
                    </div>
                  );
                })}
              </div>
              <button
                className="add-ticket"
                disabled={!projects.length}
                onClick={add}
              >
                <Plus size={15} />
                {addLabel}
              </button>
            </div>
          );
        })}
      </div>
    </>
  );
}
type ClientTasksProps = Pick<Actions, "t" | "lang"> & {
  tasks: Task[];
  openTask: (k: Task) => void;
};

export function ClientTasks({
  tasks,
  t,
  lang,
  openTask,
  users,
}: ClientTasksProps & { users?: Workspace["users"] }) {
  const owners = users && new Map(users.map((u) => [u.email, u.name]));
  const [selected, select] = useState<"start" | "cycle">();
  const [period, setPeriod] = useState("");
  const current = iso().slice(0, 7);
  const cycle = tasks.filter((k) => k.category === "cycle");
  const months = [...new Set([current, ...cycle.map((k) => k.due.slice(0, 7))])]
    .sort()
    .reverse();
  const month = months.includes(period) ? period : current;
  const groups = {
    start: tasks.filter((k) => k.category === "start"),
    cycle: cycle.filter((k) => k.due.startsWith(month)),
  };
  const visible = selected ? groups[selected] : tasks;
  const categories = taskCategories(t);
  const statuses = statusLabels(t);
  const noTasks = t(
    "Brak zadań",
    "No tasks",
    "Sin tareas",
    "Keine Aufgaben",
    "Nicio sarcină",
  );
  return (
    <section className="card details client-tasks">
      <div className="split">
        <h2>{t("Zadania", "Tasks", "Tareas", "Aufgaben", "Sarcini")}</h2>
        {selected && (
          <button className="link" onClick={() => select(undefined)}>
            {t(
              "Pokaż wszystkie",
              "Show all",
              "Mostrar todas",
              "Alle anzeigen",
              "Arată toate",
            )}
          </button>
        )}
      </div>
      <div className="task-summaries">
        {(["start", "cycle"] as const).map((key) => {
          const total = groups[key].length;
          const done = groups[key].filter((k) => isDone(k.status)).length;
          const percent = total ? (100 * done) / total : 0;
          return (
            <div className="task-summary" key={key}>
              <button
                aria-pressed={selected === key}
                onClick={() => select(selected === key ? undefined : key)}
              >
                <strong>{categories[key]}</strong>
                {total ? (
                  <>
                    <span className="split">
                      <span>
                        {statuses[3]} {done}/{total}
                      </span>
                      <b>
                        {done === total
                          ? 100
                          : Math.min(99, Math.round(percent))}
                        %
                      </b>
                    </span>
                    <span className="task-meter">
                      <span
                        style={{
                          width: percent + "%",
                          background: done === total ? colors[3] : undefined,
                        }}
                      />
                    </span>
                  </>
                ) : (
                  <small>{noTasks}</small>
                )}
              </button>
              {key === "start" ? (
                <small>
                  {t(
                    "Cały okres współpracy",
                    "All time",
                    "Todo el período",
                    "Gesamter Zeitraum",
                    "Toată perioada",
                  )}
                </small>
              ) : (
                <select
                  aria-label={t(
                    "Miesiąc pakietu",
                    "Package month",
                    "Mes del paquete",
                    "Paketmonat",
                    "Luna pachetului",
                  )}
                  value={month}
                  onChange={(e) => {
                    setPeriod(e.target.value);
                    select("cycle");
                  }}
                >
                  {months.map((m) => (
                    <option key={m} value={m}>
                      {monthLabel(m, lang)}
                    </option>
                  ))}
                </select>
              )}
            </div>
          );
        })}
      </div>
      {!visible.length && <p className="empty">{noTasks}</p>}
      {visible.map((k) => (
        <button
          className={owners ? "taskRow client-task-row" : "split taskRow"}
          key={k.id}
          onClick={() => openTask(k)}
        >
          <strong>
            {k.title}
            <small>
              {categories[k.category ?? "ongoing"]} · {dayLabel(k.due, lang)}{" "}
              {k.due.slice(0, 4)}
            </small>
          </strong>
          {owners && (
            <>
              <span
                className="task-assignee"
                title={owners.get(k.owner) || k.owner}
              >
                {shortName(owners.get(k.owner) || k.owner)}
              </span>
              <TaskTime id={k.id} />
            </>
          )}
          <span className="row">
            <i style={{ background: colors[k.status] }} />
            {statuses[k.status]}
          </span>
        </button>
      ))}
    </section>
  );
}

export function SiteStack({ client, t }: { client: Client; t: T }) {
  const tech = Array.from(
    new Set(
      (client.technologies || "")
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean),
    ),
  );
  return (
    <div className="site-stack row">
      <span>
        <PanelsTopLeft size={16} /> CMS · {client.cms || "—"}
      </span>
      {tech.length ? (
        tech.map((name) => {
          const Icon = /commerce|shop|magento/i.test(name)
            ? ShoppingBag
            : /analytics|ga4|matomo/i.test(name)
              ? ChartColumn
              : /gtm|tag manager/i.test(name)
                ? Tags
                : /sql|mongo|redis/i.test(name)
                  ? Database
                  : /cloudflare|nginx|apache/i.test(name)
                    ? Server
                    : CodeXml;
          return (
            <span key={name}>
              <Icon size={15} />
              {name}
            </span>
          );
        })
      ) : (
        <small>
          {t(
            "Technologie",
            "Technologies",
            "Tecnologías",
            "Technologien",
            "Tehnologii",
          )}{" "}
          · —
        </small>
      )}
    </div>
  );
}

export function CustomerDetails({
  client: c,
  data,
  user,
  tasks,
  t,
  lang,
  save,
  busy,
  openTask,
  sync,
}: Actions &
  ClientTasksProps & {
    client: Client;
    sync: boolean;
  }) {
  return (
    <>
      <ClientTasks key={c.id} {...{ tasks, t, lang, openTask }} />
      <section className="card details">
        <h2>
          {t(
            "Osoba kontaktowa",
            "Contact person",
            "Contacto",
            "Kontaktperson",
            "Persoană de contact",
          )}
        </h2>
        <strong>{c.contact}</strong>
        {c.email && (
          <a className="link" href={"mailto:" + c.email}>
            <Mail size={15} />
            {c.email}
          </a>
        )}
        <p>{languages[c.lang as Lang]}</p>
        {user.role !== "client" && (
          <div className="row account-manager">
            <UserRoundCheck size={16} />
            {t(
              "Opiekun",
              "Manager",
              "Responsable",
              "Betreuer",
              "Responsabil",
            )}{" "}
            · {data.users.find((u) => u.email === c.manager)?.name || "—"}
          </div>
        )}
        {sync && (
          <button
            disabled={busy}
            className="btn"
            onClick={() => save("sync/" + c.id, {})}
          >
            <RefreshCw size={16} />
            Google ·{" "}
            {t(
              "Synchronizuj",
              "Sync",
              "Sincronizar",
              "Synchronisieren",
              "Sincronizare",
            )}
          </button>
        )}
      </section>
      <Chat key={c.id} cid={c.id} t={t} lang={lang} external={false} />
    </>
  );
}
export function Library({
  t,
  data,
  kind,
  id,
  navigate,
  edit,
  openTask,
}: Actions & {
  kind: Doc["kind"];
  id: number;
  navigate: (s: string) => void;
  edit: (d: Doc) => void;
  openTask: (k: Partial<Task>) => void;
}) {
  const [filter, set] = useState("");
  const pages = data.pages.filter(
    (d) =>
      d.kind === kind &&
      (d.title + " " + d.body).toLowerCase().includes(filter.toLowerCase()),
  );
  const current = pages.find((d) => d.id === id) || pages[0];
  return (
    <div className="library">
      <section className="card">
        <input
          placeholder={t("Szukaj", "Search", "Buscar", "Suchen", "Caută")}
          value={filter}
          onChange={(e) => set(e.target.value)}
        />
        {[...new Set(pages.map((d) => d.folder))].map((folder) => (
          <div key={folder}>
            <h4 className="row">
              <Folder size={15} />
              {folder}
            </h4>
            {pages
              .filter((d) => d.folder === folder)
              .map((d) => (
                <button
                  className={"result " + (d === current ? "active" : "")}
                  key={d.id}
                  onClick={() => navigate(kind + "/" + d.id)}
                >
                  <FileText />
                  {d.title}
                </button>
              ))}
          </div>
        ))}
      </section>
      <section className="card article">
        {current ? (
          <>
            <div className="split">
              <h2>{current.title}</h2>
              <button
                aria-label={t(
                  "Edytuj",
                  "Edit",
                  "Editar",
                  "Bearbeiten",
                  "Editează",
                )}
                className="circle"
                onClick={() => edit(current)}
              >
                <Pencil size={16} />
              </button>
            </div>
            <Article text={current.body} />
            {kind === "template" && data.clients.length > 0 && (
              <button
                className="btn primary"
                onClick={() =>
                  openTask({ title: current.title, body: current.body })
                }
              >
                <ArrowUpRight size={17} />
                {t(
                  "Użyj szablonu",
                  "Use template",
                  "Usar plantilla",
                  "Vorlage nutzen",
                  "Folosește șablonul",
                )}
              </button>
            )}
          </>
        ) : (
          empty(t)
        )}
      </section>
    </div>
  );
}
export function Access({
  t,
  data,
  save,
  edit,
}: Actions & { edit: (u: Actions["data"]["users"][number]) => void }) {
  const [filter, setFilter] = useState("");
  const positions = positionNames(t);
  const users = data.users.filter(
    (u) =>
      !filter || (u.role !== "client" && (u.position || "none") === filter),
  );
  const editTeam = t(
    "Edytuj rolę i firmy",
    "Edit role and companies",
    "Editar rol y empresas",
    "Rolle und Firmen bearbeiten",
    "Editează rolul și firmele",
  );
  const account = t("Konto", "Account", "Cuenta", "Konto", "Cont");
  const scope = t(
    "Firmy i domeny",
    "Companies and domains",
    "Empresas y dominios",
    "Firmen und Domains",
    "Firme și domenii",
  );
  return (
    <section className="card details access-list">
      <div className="split access-tools">
        <h2>
          {t("Użytkownicy", "Users", "Usuarios", "Benutzer", "Utilizatori")}{" "}
          <em>{users.length}</em>
        </h2>
        <select
          aria-label={positionLabel(t)}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="">
            {t(
              "Wszystkie konta",
              "All accounts",
              "Todas las cuentas",
              "Alle Konten",
              "Toate conturile",
            )}
          </option>
          {Object.entries(positions).map(([key, title]) => (
            <option key={key} value={key}>
              {title}
            </option>
          ))}
          <option value="none">{noPosition(t)}</option>
        </select>
      </div>
      <div className="access-grid access-columns">
        <span>{account}</span>
        <span>{positionLabel(t)}</span>
        <span>{scope}</span>
      </div>
      {!users.length && (
        <p className="empty">
          {t(
            "Brak osób z tą rolą.",
            "No one has this role.",
            "Nadie tiene este rol.",
            "Niemand hat diese Rolle.",
            "Nimeni nu are acest rol.",
          )}
        </p>
      )}
      {users.map((u) => (
        <div className="access-grid access-person" key={u.email}>
          <div className="access-identity">
            <strong>{u.name}</strong>
            <small>{u.email}</small>
          </div>
          <div className="access-position">
            {u.position && (
              <span className="position" data-position={u.position}>
                {positions[u.position]}
              </span>
            )}
            {u.role === "staff" && !u.position && <span>{noPosition(t)}</span>}
            <small>{roleName(t, u.role)}</small>
          </div>
          <div className="access-scope">
            {u.role === "client"
              ? data.clients
                  .filter((c) => u.domains?.includes(c.id))
                  .map((c) => c.domain)
                  .join(" · ")
              : u.role === "admin"
                ? t(
                    "Wszystkie firmy",
                    "All companies",
                    "Todas las empresas",
                    "Alle Firmen",
                    "Toate firmele",
                  )
                : u.companies.map((f) => (
                    <span key={f}>
                      <i className="firm-dot" data-company={f} />
                      {f}
                    </span>
                  ))}
          </div>
          <div className="row access-actions">
            <button
              className="circle"
              aria-label={
                (u.role === "client"
                  ? t("Domeny", "Domains", "Dominios", "Domains", "Domenii")
                  : u.role === "admin"
                    ? positionLabel(t)
                    : editTeam) +
                " · " +
                u.name
              }
              onClick={() => edit(u)}
            >
              <Pencil size={16} />
            </button>
            {u.role !== "admin" && (
              <Remove
                t={t}
                onRemove={() =>
                  save(
                    "users?email=" + encodeURIComponent(u.email),
                    undefined,
                    "DELETE",
                  )
                }
              />
            )}
          </div>
        </div>
      ))}
    </section>
  );
}
