import { useState, useEffect } from "react";
import {
  ArrowRight,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Gauge,
  Mail,
  MessageSquare,
  Settings2,
  Target,
  TriangleAlert,
  Ticket,
} from "lucide-react";
import {
  api,
  asDate,
  colors,
  dayLabel,
  iso,
  isDone,
  message,
  monthLabel,
  shift,
  statusLabels,
  type Client,
  type Lang,
  type Session,
  type T,
  type Task,
} from "./model";
import { Dialog } from "./Dialog";
import { Chat } from "./Chat";
import { useTracker, formatTime } from "./tracking";
import { useRequest } from "./projects";
import { CompanyLogo } from "./Brand";
import { useGoogleAgenda } from "./GoogleAgenda";
import "./overview.css";

type Signal = {
  client: number;
  source: "google" | "cms" | "sync" | "ticket";
  reference: string;
  title: string;
  url?: string;
  severity: string;
};
type Thread = {
  client: number;
  channel: "team" | "client";
  author: string;
  last: number;
  body: string;
  count: number;
};
type Approval = { client: number; kind: "changes" | "content"; title: string };
type OverviewData = {
  starts: number[];
  totals: number[];
  clients: number[];
  month: string;
  goal: { hours: number; target: number | null } | null;
  approvals: Approval[];
  issues: Signal[];
  messages: Thread[];
  stale: number[];
  google: number;
  hooks: number;
};
type Props = {
  t: T;
  lang: Lang;
  projects: Client[];
  tasks: Task[];
  company: string;
  email: string;
  session: Session;
  version: number;
  openTask: (task: Task) => void;
  navigate: (path: string) => void;
  board: () => void;
};
type Common = { t: T; lang: Lang };
type Work = Common & {
  tasks: Task[];
  names: Map<number, string>;
  board: () => void;
  openTask: Props["openTask"];
};

function monthDays(month: string) {
  const first = asDate(month + "-01");
  return Array.from(
    {
      length: new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate(),
    },
    (_, i) => shift(month + "-01", i),
  );
}

function WorkStats({
  data,
  t,
  lang,
  tasks,
  company,
  email,
  refresh,
}: Common & {
  data: OverviewData;
  tasks: Task[];
  company: string;
  email: string;
  refresh: () => void;
}) {
  const { running, offset } = useTracker();
  const [period, choose] = useState(0);
  const [editing, edit] = useState(false);
  const [now, tick] = useState(Date.now);
  const { busy, run, error, fail } = useRequest(t);
  const live =
    running && tasks.some((k) => k.id === running.task) ? running : undefined;
  useEffect(() => {
    if (!live) return;
    tick(Date.now());
    const timer = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [live?.id]);
  const duration = (i: number) =>
    data.totals[i] +
    (live
      ? Math.max(0, now + offset - Math.max(data.starts[i], live.started))
      : 0);
  const due = tasks.filter(
    (k) => k.owner === email && k.due.startsWith(data.month),
  );
  const done = due.filter((k) => isDone(k.status)).length;
  const goal = data.goal?.target ?? due.length;
  const planned =
    data.goal?.hours ??
    monthDays(data.month).filter((d) => ![0, 6].includes(asDate(d).getDay()))
      .length * 8;
  const hours = duration(2) / 3600000;
  const planLabel = t(
    "Plan na miesiąc",
    "Monthly plan",
    "Plan mensual",
    "Monatsplan",
    "Plan lunar",
  );
  const periodLabels = [
    t("Dzień", "Day", "Día", "Tag", "Zi"),
    t("Tydzień", "Week", "Semana", "Woche", "Săptămână"),
    t("Miesiąc", "Month", "Mes", "Monat", "Lună"),
  ];
  const progress = (value: number, total: number) => (
    <div className="work-meter">
      <div>
        <b>{total ? Math.round((value / total) * 100) + "%" : "—"}</b>
      </div>
      <div className="work-bar">
        <i
          style={{
            width: Math.min(100, total ? (value / total) * 100 : 0) + "%",
          }}
        />
      </div>
    </div>
  );
  return (
    <div className="work-stats">
      <section className="card personal-clock">
        <div className="split">
          <h2>
            <Clock3 size={18} />
            {t(
              "Czas pracy",
              "Time tracked",
              "Tiempo registrado",
              "Arbeitszeit",
              "Timp lucrat",
            )}
          </h2>
          <div className="personal-switch">
            {periodLabels.map((s, i) => (
              <button
                key={i}
                aria-pressed={i === period}
                onClick={() => choose(i)}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
        <b className="personal-time">{formatTime(duration(period))}</b>
        <small>
          {new Date(data.starts[period]).toLocaleDateString(lang, {
            day: "numeric",
            month: "long",
          })}
          {period > 0 ? " – " + dayLabel(iso(), lang) : ""}{" "}
          {live && (
            <span className="work-live">
              ●{" "}
              {t(
                "Licznik działa",
                "Timer running",
                "En curso",
                "Timer läuft",
                "Cronometru activ",
              )}
            </span>
          )}
        </small>
      </section>
      <section className="card personal-target">
        <h2>
          <Target size={18} />
          {t(
            "Realizacja celu",
            "Goal progress",
            "Progreso",
            "Zielerreichung",
            "Progres",
          )}
        </h2>
        {progress(done, goal)}
        <small>
          {done} / {goal} ·{" "}
          {t(
            "Zadania na ten miesiąc",
            "Tasks due this month",
            "Tareas de este mes",
            "Aufgaben dieses Monats",
            "Sarcini din această lună",
          )}
        </small>
      </section>
      <section className="card personal-capacity">
        <div className="split">
          <h2>
            <Gauge size={18} />
            {t(
              "Wykorzystanie czasu",
              "Capacity used",
              "Capacidad usada",
              "Auslastung",
              "Capacitate utilizată",
            )}
          </h2>
          <button
            className="plain"
            aria-label={planLabel}
            title={planLabel}
            onClick={() => {
              fail("");
              edit(true);
            }}
          >
            <Settings2 size={17} />
          </button>
        </div>
        {progress(hours, planned)}
        <small>
          {hours.toLocaleString(lang, { maximumFractionDigits: 2 })} / {planned}{" "}
          h · {monthLabel(data.month, lang)}
        </small>
      </section>
      {editing && (
        <Dialog close={() => edit(false)}>
          <h2>{planLabel}</h2>
          <p>
            {monthLabel(data.month, lang)} ·{" "}
            {company ||
              t(
                "Wszystkie firmy",
                "All companies",
                "Todas las empresas",
                "Alle Firmen",
                "Toate companiile",
              )}
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const ok = await run(async () => {
                await api(
                  "overview/goal",
                  {
                    company,
                    month: data.month,
                    hours: Number(f.get("hours")),
                    target: Number(f.get("target")) || null,
                  },
                  "PUT",
                );
                return true;
              });
              if (ok) {
                edit(false);
                refresh();
              }
            }}
          >
            <label>
              {t(
                "Dostępne godziny",
                "Available hours",
                "Horas disponibles",
                "Verfügbare Stunden",
                "Ore disponibile",
              )}
              <input
                required
                name="hours"
                type="number"
                min={1}
                max={744}
                defaultValue={planned}
              />
            </label>
            <label>
              {t(
                "Cel liczbowy zadań",
                "Task target",
                "Objetivo de tareas",
                "Aufgabenziel",
                "Număr țintă de sarcini",
              )}
              <input
                name="target"
                type="number"
                min={1}
                max={100000}
                defaultValue={data.goal?.target ?? ""}
                placeholder={String(due.length)}
              />
            </label>
            <small>
              {t(
                "Domyślnie liczymy 8 godzin od poniedziałku do piątku. Pusty cel obejmuje wszystkie Twoje zadania z terminem w tym miesiącu.",
                "Defaults to 8 hours per weekday. Leave target blank for all tasks due this month.",
                "8 h por día laborable. Deja el objetivo vacío para incluir todas las tareas del mes.",
                "8 Stunden pro Wochentag. Leeres Ziel zählt alle diesen Monat fälligen Aufgaben.",
                "8 ore pe zi lucrătoare. Fără țintă se includ toate sarcinile lunii.",
              )}
            </small>
            {error && <p role="alert">{error}</p>}
            <button className="btn primary" disabled={busy}>
              {t("Zapisz", "Save", "Guardar", "Speichern", "Salvează")}
            </button>
          </form>
        </Dialog>
      )}
    </div>
  );
}

function Planner({ t, lang, tasks, names, openTask, board }: Work) {
  const today = iso();
  const [month, selectMonth] = useState(today.slice(0, 7));
  const [view, setView] = useState("all");
  const days = monthDays(month);
  const emptyDays = (asDate(days[0]).getDay() + 6) % 7;
  const byDay = new Map<string, Task[]>();
  for (const task of tasks) {
    if (!byDay.has(task.due)) byDay.set(task.due, []);
    byDay.get(task.due)!.push(task);
  }
  const open = tasks.filter((k) => !isDone(k.status));
  const labels = statusLabels(t);
  const filters = [
    {
      id: "today",
      name: t("Na dziś", "Today", "Hoy", "Heute", "Azi"),
      rows: open.filter((k) => k.due === today),
    },
    {
      id: "late",
      name: t("Po terminie", "Overdue", "Vencidas", "Überfällig", "Întârziate"),
      rows: open.filter((k) => k.due < today),
    },
    {
      id: "soon",
      name: t("Najbliższe", "Upcoming", "Próximas", "Demnächst", "Urmează"),
      rows: open.filter((k) => k.due > today),
    },
  ];
  const selected = filters.find((f) => f.id === view);
  const visible =
    view === "all"
      ? filters.flatMap((f) => f.rows)
      : selected?.rows || byDay.get(view) || [];
  function move(delta: number) {
    const date = asDate(days[0]);
    date.setMonth(date.getMonth() + delta);
    selectMonth(iso(date).slice(0, 7));
    setView(iso(date));
  }
  return (
    <div className="work-pair">
      <section className="card personal-tasks">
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
          <button className="link" onClick={board}>
            {t("Tablica", "Board", "Tablero", "Board", "Tablă")}
            <ArrowRight size={14} />
          </button>
        </div>
        <div className="personal-switch">
          <button aria-pressed={view === "all"} onClick={() => setView("all")}>
            {t("Wszystkie", "All", "Todas", "Alle", "Toate")}
          </button>
          {filters.map((f) => (
            <button
              key={f.id}
              onClick={() => {
                setView(f.id);
                if (f.id === "today") selectMonth(today.slice(0, 7));
              }}
              aria-pressed={view === f.id}
            >
              {f.name} <strong>{f.rows.length}</strong>
            </button>
          ))}
        </div>
        {!selected && view !== "all" && (
          <h3>
            {asDate(view).toLocaleDateString(lang, { dateStyle: "full" })}
          </h3>
        )}
        <div className="personal-scroll" key={view}>
          {visible.map((task) => (
            <button
              className="personal-line"
              key={task.id}
              onClick={() => openTask(task)}
            >
              <i
                className="task-marker"
                style={{ background: colors[task.status] }}
              />
              <span className="grow">
                <b>{task.title}</b>
                <small>
                  {names.get(task.client)} · {labels[task.status]}
                </small>
              </span>
              <time
                className={
                  task.due < today && !isDone(task.status)
                    ? "personal-late"
                    : ""
                }
              >
                {task.due === today
                  ? t("Dziś", "Today", "Hoy", "Heute", "Azi")
                  : dayLabel(task.due, lang)}
              </time>
              <ChevronRight size={15} />
            </button>
          ))}
          {!visible.length && (
            <p>
              {t(
                "Brak zadań w tym terminie.",
                "No tasks for this period.",
                "Sin tareas para estas fechas.",
                "Keine Aufgaben für diesen Zeitraum.",
                "Nicio sarcină în această perioadă.",
              )}
            </p>
          )}
        </div>
      </section>
      <section className="card personal-calendar">
        <div className="split">
          <h2>
            <CalendarDays size={17} />
            {t("Harmonogram", "Schedule", "Calendario", "Kalender", "Calendar")}
          </h2>
          <div className="row">
            <button
              className="plain"
              aria-label={t(
                "Poprzedni miesiąc",
                "Previous month",
                "Mes anterior",
                "Vormonat",
                "Luna precedentă",
              )}
              onClick={() => move(-1)}
            >
              <ChevronLeft size={17} />
            </button>
            <button
              onClick={() => {
                selectMonth(today.slice(0, 7));
                setView("today");
              }}
            >
              {monthLabel(month, lang)}
            </button>
            <button
              className="plain"
              aria-label={t(
                "Następny miesiąc",
                "Next month",
                "Mes siguiente",
                "Nächster Monat",
                "Luna următoare",
              )}
              onClick={() => move(1)}
            >
              <ChevronRight size={17} />
            </button>
          </div>
        </div>
        <div className="personal-month">
          {Array.from({ length: 7 }, (_, i) => (
            <small key={i}>
              {new Date(2024, 0, i + 1).toLocaleDateString(lang, {
                weekday: "short",
              })}
            </small>
          ))}
          {days.map((date, i) => {
            const list = byDay.get(date) || [];
            const late = date < today && list.some((k) => !isDone(k.status));
            const selected =
              date === view || (view === "today" && date === today);
            return (
              <button
                key={date}
                style={i === 0 ? { gridColumnStart: emptyDays + 1 } : undefined}
                className={late ? "is-late" : ""}
                aria-pressed={selected}
                aria-current={date === today ? "date" : undefined}
                aria-label={date + " · " + list.length}
                onClick={() => setView(date)}
              >
                {i + 1}
                {!!list.length && <span>{list.length}</span>}
              </button>
            );
          })}
        </div>
        <small>
          {t(
            "Wybierz dzień, aby zobaczyć zadania. Czerwone liczby oznaczają zaległości.",
            "Select a date to see tasks. Red indicates overdue work.",
            "Elige un día. Rojo indica retrasos.",
            "Tag auswählen. Rot markiert überfällige Aufgaben.",
            "Alege o zi. Roșu indică întârzieri.",
          )}
        </small>
      </section>
    </div>
  );
}

function Activity({
  session,
  t,
  data,
  clients,
  navigate,
  refresh,
  lang,
}: Common & {
  session: Session;
  data: OverviewData;
  clients: Client[];
  navigate: Props["navigate"];
  refresh: () => void;
}) {
  const [section, select] = useState<"messages" | "approvals" | "alerts">(
    "messages",
  );
  const [expanded, expand] = useState(false);
  const mail = useGoogleAgenda({ source: "mail", session, clients, t, lang });
  const calendar = useGoogleAgenda({
    source: "calendar",
    session,
    clients,
    t,
    lang,
  });
  const [chat, open] = useState<Thread>();
  const { busy, run, error } = useRequest(t);
  const names = new Map(clients.map((c) => [c.id, c.name]));
  const urgent = data.issues.filter((s) => s.severity === "critical");
  const regular = data.issues.filter((s) => s.severity !== "critical");
  const alerts: Signal[] = [
    ...regular.filter((s) => s.source !== "ticket"),
    ...data.stale.map((client) => ({
      client,
      source: "sync" as const,
      reference: "stale",
      title: "stale",
      severity: "warning",
    })),
  ];
  const tickets = regular.filter((s) => s.source === "ticket");
  const pending = clients
    .map((client) => ({
      client,
      rows: data.approvals.filter((a) => a.client === client.id),
    }))
    .filter((p) => p.rows.length);
  function issueText(s: Signal) {
    if (s.source !== "sync") return s.title;
    if (s.title === "sync")
      return t(
        "Synchronizacja Google nie powiodła się",
        "Google sync failed",
        "Error de sincronización",
        "Google-Synchronisierung fehlgeschlagen",
        "Sincronizare eșuată",
      );
    if (s.title === "unavailable")
      return t(
        "Nie udało się odczytać map witryny",
        "Could not read sitemaps",
        "Error al leer sitemaps",
        "Sitemaps nicht verfügbar",
        "Nu s-au putut citi hărțile",
      );
    if (s.title === "stale")
      return t(
        "Brak aktualnych danych Google",
        "Google data out of date",
        "Datos de Google desactualizados",
        "Google-Daten veraltet",
        "Date Google neactualizate",
      );
    return (
      t(
        "Mapa witryny · błędy / ostrzeżenia",
        "Sitemap · errors / warnings",
        "Sitemap · errores / avisos",
        "Sitemap · Fehler / Warnungen",
        "Sitemap · erori / avertismente",
      ) +
      " " +
      s.title
    );
  }
  const general = t(
    "Przejdź do projektu",
    "Go to project",
    "Ir al proyecto",
    "Zum Projekt",
    "Deschide proiectul",
  );
  function issue(s: Signal) {
    const critical = s.severity === "critical";
    const Icon = s.source === "ticket" ? Ticket : TriangleAlert;
    const body = (
      <>
        <Icon size={17} className={critical ? "personal-late" : ""} />
        <span className="grow">
          <b>{issueText(s)}</b>
          <small>
            {names.get(s.client)} ·{" "}
            {s.source === "cms"
              ? "CMS"
              : s.source === "ticket"
                ? "Ticket"
                : "Google"}
          </small>
        </span>
        {critical && (
          <em className="personal-late">
            {t("Krytyczny", "Critical", "Crítico", "Kritisch", "Critic")}
          </em>
        )}
        <ChevronRight size={14} />
      </>
    );
    const key = s.client + "-" + s.source + "-" + s.reference;
    return s.url?.startsWith("https://") ? (
      <a
        key={key}
        className="personal-line"
        href={s.url}
        target="_blank"
        rel="noreferrer"
      >
        {body}
      </a>
    ) : (
      <button
        className="personal-line"
        key={key}
        title={general}
        onClick={() => navigate("client/" + s.client)}
      >
        {body}
      </button>
    );
  }

  const inboxCount =
    data.messages.reduce((n, r) => n + r.count, 0) +
    tickets.length +
    mail.count;
  const tabs = [
    [
      "messages",
      t("Wiadomości", "Messages", "Mensajes", "Nachrichten", "Mesaje"),
      inboxCount,
    ],
    [
      "approvals",
      t("Zgody", "Approvals", "Aprobaciones", "Freigaben", "Aprobări"),
      data.approvals.length,
    ],
    [
      "alerts",
      t("Alerty", "Alerts", "Alertas", "Warnungen", "Alerte"),
      alerts.length,
    ],
  ] as const;
  return (
    <>
      {urgent.length > 0 && (
        <section className="card urgent-feeds" role="alert">
          {urgent.map(issue)}
        </section>
      )}
      <div className="work-feeds">
        <section className="card personal-feed personal-inbox">
          <div className="split">
            <div className="activity-tabs">
              {tabs.map(([id, label, count]) => (
                <button
                  key={id}
                  aria-pressed={section === id}
                  onClick={() => select(id)}
                >
                  {label}
                  {count > 0 && <em>{count}</em>}
                </button>
              ))}
            </div>
            {section === "messages" && mail.refreshButton}
          </div>
          {section === "messages" && (
            <div className="personal-scroll" key="messages">
              {error && <p role="alert">{error}</p>}
              {data.messages.map((row) => (
                <div key={row.last} className="personal-thread">
                  <button className="personal-line" onClick={() => open(row)}>
                    <MessageSquare size={16} />
                    <span className="grow">
                      <b>
                        {names.get(row.client)} · {row.author}
                      </b>
                      <small>
                        {row.channel === "team" &&
                          t("Zespół", "Team", "Equipo", "Team", "Echipă") +
                            " · "}
                        {row.body}
                      </small>
                    </span>
                    {row.count > 1 && <em>{row.count}</em>}
                  </button>
                  <button
                    className="plain"
                    disabled={busy}
                    aria-label={
                      t(
                        "Oznacz jako przeczytane",
                        "Mark as read",
                        "Marcar como leído",
                        "Als gelesen markieren",
                        "Marchează ca citit",
                      ) +
                      " · " +
                      names.get(row.client)
                    }
                    onClick={() =>
                      run(async () => {
                        await api("overview/read/" + row.last, {});
                        refresh();
                      })
                    }
                  >
                    <Check size={17} />
                  </button>
                </div>
              ))}
              {tickets.map(issue)}

              {mail.list}
              {!inboxCount && (
                <p>
                  {t(
                    "Brak nowych wiadomości i zgłoszeń.",
                    "No new messages or tickets.",
                    "Sin mensajes ni tickets nuevos.",
                    "Keine neuen Nachrichten oder Tickets.",
                    "Niciun mesaj sau tichet nou.",
                  )}
                </p>
              )}
            </div>
          )}
          {section === "approvals" && (
            <div className="personal-scroll" key="approvals">
              {pending.map(({ client, rows }) => {
                const subject =
                  t(
                    "Prośba o akceptację",
                    "Approval request",
                    "Solicitud de aprobación",
                    "Bitte um Freigabe",
                    "Cerere de aprobare",
                  ) +
                  " · " +
                  (client.domain || client.name);
                const body =
                  t(
                    "Dzień dobry,\n\nproszę o sprawdzenie poniższych pozycji w panelu klienta i przesłanie decyzji.",
                    "Please review these items in the client portal.",
                    "Revise estos elementos en el portal.",
                    "Bitte prüfen Sie diese Punkte im Kundenportal.",
                    "Vă rugăm să verificați aceste elemente în portal.",
                  ) +
                  "\n\n" +
                  rows.map((r) => "• " + r.title).join("\n");
                return (
                  <div key={client.id} className="approval-entry">
                    <div className="split">
                      <b>{client.name}</b>
                      <a
                        className="link"
                        href={
                          "mailto:" +
                          encodeURIComponent(client.email) +
                          "?subject=" +
                          encodeURIComponent(subject) +
                          "&body=" +
                          encodeURIComponent(body)
                        }
                      >
                        <Mail size={14} />
                        {t(
                          "Przypomnij",
                          "Remind",
                          "Recordar",
                          "Erinnern",
                          "Reamintește",
                        )}
                      </a>
                    </div>
                    {(["changes", "content"] as const).map((kind) => {
                      const list = rows.filter((r) => r.kind === kind);
                      return list.length ? (
                        <button
                          key={kind}
                          onClick={() =>
                            navigate("client/" + client.id + "/portal/" + kind)
                          }
                        >
                          {kind === "changes"
                            ? t(
                                "Zmiany",
                                "Changes",
                                "Cambios",
                                "Änderungen",
                                "Modificări",
                              )
                            : t(
                                "Treści",
                                "Content",
                                "Contenido",
                                "Inhalte",
                                "Conținut",
                              )}{" "}
                          ({list.length}) · {list[0].title}
                          <ChevronRight size={14} />
                        </button>
                      ) : null;
                    })}
                  </div>
                );
              })}
              {!pending.length && (
                <p>
                  {t(
                    "Brak zgód oczekujących na decyzję klienta.",
                    "No pending client approvals.",
                    "No hay aprobaciones pendientes.",
                    "Keine offenen Freigaben.",
                    "Nu sunt aprobări în așteptare.",
                  )}
                </p>
              )}
            </div>
          )}
          {section === "alerts" && (
            <div className="personal-scroll" key="alerts">
              {alerts.map(issue)}
              {!alerts.length && (
                <p>
                  {data.google || data.hooks
                    ? t(
                        "Brak dodatkowych alertów.",
                        "No additional alerts.",
                        "Sin más alertas.",
                        "Keine weiteren Warnungen.",
                        "Nicio altă alertă.",
                      )
                    : t(
                        "Monitoring nie jest podłączony.",
                        "Monitoring not connected.",
                        "Monitorización sin conectar.",
                        "Monitoring nicht verbunden.",
                        "Monitorizare neconectată.",
                      )}
                </p>
              )}
              <small className="monitoring-status">
                Google {data.google}/{clients.length} · CMS / Helpdesk{" "}
                {data.hooks}/{clients.length}
              </small>
            </div>
          )}
        </section>
        <section className="card personal-feed">
          <div className="split">
            <h2>
              {t("Spotkania", "Meetings", "Reuniones", "Termine", "Întâlniri")}
            </h2>
            {session.demo ? <em>Demo</em> : calendar.refreshButton}
          </div>
          <div className="personal-scroll">{calendar.list}</div>
        </section>
        <section className="card personal-feed personal-clients">
          <div className="split">
            <h2>
              {t(
                "Moi klienci",
                "My clients",
                "Mis clientes",
                "Meine Kunden",
                "Clienții mei",
              )}{" "}
              <em>{clients.length}</em>
            </h2>
            {clients.length > 3 && (
              <button
                className="link"
                aria-expanded={expanded}
                onClick={() => expand(!expanded)}
              >
                {expanded
                  ? t("Zwiń", "Collapse", "Contraer", "Einklappen", "Restrânge")
                  : t(
                      "Pokaż wszystkich",
                      "Show all",
                      "Ver todos",
                      "Alle anzeigen",
                      "Arată tot",
                    )}
              </button>
            )}
          </div>
          <div className="client-preview">
            {(expanded ? clients : clients.slice(0, 3)).map((c) => (
              <button
                key={c.id}
                className="personal-line"
                onClick={() => navigate("client/" + c.id)}
              >
                <CompanyLogo compact company={c.company} />
                <b className="grow" title={c.name}>
                  {c.name}
                </b>
                <small title={c.domain}>{c.domain}</small>
                <ChevronRight size={15} />
              </button>
            ))}
            {!clients.length && (
              <p>
                {t(
                  "Brak klientów.",
                  "No clients.",
                  "No hay clientes.",
                  "Keine Kunden.",
                  "Niciun client.",
                )}
              </p>
            )}
          </div>
        </section>
      </div>
      {chat && (
        <Dialog
          close={() => {
            open(undefined);
            refresh();
          }}
        >
          <h2>{names.get(chat.client)}</h2>
          <Chat
            cid={chat.client}
            initialChannel={chat.channel}
            external={false}
            {...{ t, lang }}
          />
        </Dialog>
      )}
    </>
  );
}

export function Overview({
  t,
  lang,
  projects,
  tasks,
  company,
  email,
  session,
  openTask,
  navigate,
  board,
  version,
}: Props) {
  const tracker = useTracker();
  const [data, set] = useState<OverviewData>();
  const [error, fail] = useState("");
  const [revision, reload] = useState(0);
  const refresh = () => reload((r) => r + 1);
  useEffect(() => {
    let active = true;
    const zone =
      Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Warsaw";
    api<OverviewData>("overview?" + new URLSearchParams({ company, zone }))
      .then((res) => {
        if (active) {
          set(res);
          fail("");
        }
      })
      .catch((err) => {
        if (active) {
          fail(message(t, err));
          if (["401", "403"].includes(err.message)) set(undefined);
        }
      });
    return () => {
      active = false;
    };
  }, [company, tracker.version, revision, lang, version]);
  const mine = tasks.filter((k) => k.owner === email);
  const names = new Map(projects.map((c) => [c.id, c.name]));
  const owned = new Set(data?.clients);
  const clients = projects.filter((c) => owned.has(c.id));
  return (
    <div className="personal">
      {error && (
        <div className="split">
          <p className="error" role="alert">
            {error}
          </p>
          <button className="link" onClick={refresh}>
            {t("Ponów", "Retry", "Reintentar", "Erneut", "Reîncearcă")}
          </button>
        </div>
      )}
      {data && (
        <WorkStats {...{ t, lang, data, tasks, company, email, refresh }} />
      )}
      <Planner {...{ t, lang, names, openTask, board }} tasks={mine} />
      {data && (
        <Activity
          key={company}
          {...{ data, t, lang, clients, navigate, refresh, session }}
        />
      )}
    </div>
  );
}
