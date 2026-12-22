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
  Send,
  Pencil,
  Mountain,
  UserRoundCheck,
  Dumbbell,
  Sun,
  Box,
  Mail,
} from "lucide-react";
import {
  roleName,
  type T,
  type Task,
  type Client,
  type Report,
  type Lang,
  type Doc,
  type Comment,
  fmt,
  colors,
  statusLabels,
  taskOrder,
  isDone,
  dayLabel,
  api,
  languages,
  message,
} from "./model";
import { Article, type Actions, Remove } from "./forms";
import { TaskTimer } from "./tracking";

function Logo({ id }: { id: number }) {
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
              <span>{c.company}</span>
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
}: Actions & {
  tasks: Task[];
  projects: Client[];
  mode?: string;
  company: string;
  companies: string[];
  switchCompany: (value: string) => void;
  allCompanies: string;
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
        {companies.length > 1 && (
          <div className="firm-tabs" role="group" aria-label={allCompanies}>
            {["", ...companies].map((c) => (
              <button
                key={c}
                aria-pressed={company === c}
                onClick={() => switchCompany(c)}
              >
                {c && <i className="firm-dot" data-company={c} />}
                {c || allCompanies}
              </button>
            ))}
          </div>
        )}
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
                {cards.map((k) => (
                  <div
                    draggable
                    onDragEnd={() => over(-1)}
                    onDragStart={(e) =>
                      e.dataTransfer.setData("text/plain", String(k.id))
                    }
                    className="card ticket"
                    key={k.id}
                  >
                    <button className="ticket-open" onClick={() => openTask(k)}>
                      <small className="row">
                        <Logo id={k.client} />
                        {projectsById.get(k.client)?.name}
                        {!company && (
                          <i
                            className="firm-dot"
                            data-company={projectsById.get(k.client)?.company}
                            title={projectsById.get(k.client)?.company}
                          />
                        )}
                      </small>
                      <strong>{k.title}</strong>
                      <div className="split">
                        <small className="row">
                          <CalendarDays size={14} />
                          {dayLabel(k.due, lang)}
                        </small>
                        <small>{owners.get(k.owner) || k.owner}</small>
                      </div>
                    </button>
                    <TaskTimer id={k.id} />
                  </div>
                ))}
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
export function CustomerDetails({
  client: c,
  tasks,
  t,
  lang,
  save,
  busy,
  version,
  openTask,
  sync,
}: Actions & {
  client: Client;
  tasks: Task[];
  version: number;
  openTask: (k: Task) => void;
  sync: boolean;
}) {
  const [thread, set] = useState<Comment[]>([]),
    [text, type] = useState(""),
    [error, fail] = useState("");
  useEffect(() => {
    let current = true;
    set([]);
    type("");
    fail("");
    api<Comment[]>("comments/" + c.id)
      .then((rows) => {
        if (current) set(rows);
      })
      .catch((e) => fail(message(t, e)));
    return () => {
      current = false;
    };
  }, [c.id, version]);
  return (
    <>
      <section className="card details">
        <h2>{t("Zadania", "Tasks", "Tareas", "Aufgaben", "Sarcini")}</h2>
        {tasks.map((k) => (
          <button
            className="split taskRow"
            key={k.id}
            onClick={() => openTask(k)}
          >
            <strong>
              {k.title}
              <small>{dayLabel(k.due, lang)}</small>
            </strong>
            <span className="row">
              <i style={{ background: colors[k.status] }} />
              {statusLabels(t)[k.status]}
            </span>
          </button>
        ))}
        {!tasks.length && <p>{empty(t)}</p>}
      </section>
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
        <a className="link" href={"mailto:" + c.email}>
          <Mail size={15} />
          {c.email}
        </a>
        <p>{languages[c.lang as Lang]}</p>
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
      <section className="card details thread">
        <h2>
          {t(
            "Komentarze",
            "Comments",
            "Comentarios",
            "Kommentare",
            "Comentarii",
          )}
        </h2>
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            save("comments", { client: c.id, body: text });
          }}
        >
          <input
            required
            maxLength={5000}
            value={text}
            onChange={(e) => type(e.target.value)}
            placeholder={t(
              "Napisz komentarz…",
              "Write a comment…",
              "Comentario…",
              "Kommentar…",
              "Comentariu…",
            )}
          />
          <button className="btn primary" disabled={busy} aria-label="Send">
            <Send size={17} />
          </button>
        </form>
        {error}
        {thread.map((r) => (
          <article key={r.id}>
            <b>{r.author}</b> ·{" "}
            {new Date(r.created * 1000).toLocaleString(lang)}
            <p>{r.body}</p>
          </article>
        ))}
      </section>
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
  return (
    <section className="card details access-list">
      {data.users.map((u) => (
        <div className="taskRow row" key={u.email}>
          <strong className="grow">
            {u.name}
            <small>{u.email}</small>
          </strong>
          <span>
            {roleName(t, u.role)}
            <small>
              {u.role === "staff"
                ? u.companies.join(" · ")
                : data.clients.find((c) => c.id === u.client)?.name}
            </small>
          </span>
          {u.role === "staff" && (
            <button
              className="circle"
              aria-label={
                t("Firmy", "Companies", "Empresas", "Firmen", "Companii") +
                " · " +
                u.name
              }
              onClick={() => edit(u)}
            >
              <Pencil size={16} />
            </button>
          )}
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
      ))}
    </section>
  );
}
