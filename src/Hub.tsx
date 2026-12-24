import { useEffect, useRef, useState, type RefObject } from "react";
import {
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Video,
  Plus,
  ListChecks,
  MessagesSquare,
  Send,
  X,
  Minus,
  RefreshCw,
} from "lucide-react";
import {
  type Session,
  type Task,
  type Client,
  iso,
  asDate,
  shift,
} from "./model";
import { Dialog } from "./Dialog";
import { createShortcut, type CreateKind } from "./Help";
import { Chat } from "./Chat";
import { call, linked, prepareGoogle } from "./google";
import type { Lang, T } from "./model";
import "./hub.css";

type Entry = {
  id?: string;
  title: string;
  start: string;
  end: string;
  meet: boolean;
  url?: string;
  link?: string;
  allDay?: boolean;
  client?: number;
  guests?: string;
};
type GEvent = {
  id: string;
  summary?: string;
  start: { dateTime?: string; date?: string };
  end: { dateTime?: string; date?: string };
  hangoutLink?: string;
  htmlLink?: string;
  extendedProperties?: { private?: { crmClient?: string } };
};
const root = "calendar/v3/calendars/primary/events";
function stamp(d: Date) {
  return iso(d) + "T" + d.toTimeString().slice(0, 5);
}
function blank(meet: boolean, client: number, day?: string): Entry {
  const d = new Date();
  d.setHours(d.getHours() + 1, 0, 0, 0);
  const start = day ? day + "T09:00" : stamp(d);
  return {
    title: "",
    meet,
    client,
    start,
    end: stamp(new Date(Date.parse(start) + 3600000)),
  };
}
function entry(e: GEvent): Entry {
  return {
    id: e.id,
    title: e.summary || "Bez tytułu",
    start: e.start.dateTime ? stamp(new Date(e.start.dateTime)) : e.start.date!,
    end: e.end.dateTime ? stamp(new Date(e.end.dateTime)) : e.end.date!,
    meet: !!e.hangoutLink,
    url: e.hangoutLink,
    link: e.htmlLink,
    allDay: !!e.start.date,
    client: Number(e.extendedProperties?.private?.crmClient) || 0,
  };
}
type Common = { session: Session; projects: Client[] };
const localKey = (s: Session) => "agenda." + s.user!.email;
function saved(s: Session): Entry[] {
  return JSON.parse(localStorage.getItem(localKey(s)) || "[]");
}
function Editor({
  session,
  projects,
  initial,
  close,
  done,
}: Common & {
  initial: Entry;
  close: () => void;
  done: (day: string, url?: string) => void;
}) {
  const [e, set] = useState(initial),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const change = (x: Partial<Entry>) => set({ ...e, ...x });
  async function submit(remove = false) {
    if (
      busy ||
      (remove &&
        !confirm("Usunąć wydarzenie z kalendarza i powiadomić uczestników?"))
    )
      return;
    wait(true);
    fail("");
    try {
      const guests = (e.guests || "").split(/[,;\s]+/).filter(Boolean);
      if (guests.length > 20 || guests.some((g) => !/^\S+@[^@]+\.\S+$/.test(g)))
        throw Error("Podaj do 20 adresów e-mail oddzielonych przecinkiem.");
      if (!remove && !(Date.parse(e.start) < Date.parse(e.end)))
        throw Error("Koniec musi wypadać po rozpoczęciu.");
      let url = e.url;
      if (session.demo) {
        const list = saved(session).filter((x) => x.id !== e.id);
        if (!remove) list.push({ ...e, id: e.id || crypto.randomUUID() });
        localStorage.setItem(localKey(session), JSON.stringify(list));
      } else {
        const path =
          root +
          (e.id ? "/" + encodeURIComponent(e.id) : "") +
          "?sendUpdates=all" +
          (remove ? "" : "&conferenceDataVersion=1");
        const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        const result = await call<GEvent>(
          session,
          "calendar",
          path,
          remove
            ? undefined
            : {
                summary: e.title.trim(),
                start: {
                  dateTime: new Date(e.start).toISOString(),
                  timeZone: zone,
                },
                end: {
                  dateTime: new Date(e.end).toISOString(),
                  timeZone: zone,
                },
                extendedProperties: {
                  private: { crmClient: String(e.client || 0) },
                },
                ...(!e.id && guests.length
                  ? { attendees: guests.map((email) => ({ email })) }
                  : {}),
                ...(e.meet && !initial.id
                  ? {
                      conferenceData: {
                        createRequest: {
                          requestId: crypto.randomUUID(),
                          conferenceSolutionKey: { type: "hangoutsMeet" },
                        },
                      },
                    }
                  : {}),
              },
          remove ? "DELETE" : e.id ? "PATCH" : "POST",
        );
        url = result?.hangoutLink;
      }
      window.dispatchEvent(new Event("agenda-change"));
      done(e.start.slice(0, 10), remove ? undefined : url);
    } catch (err) {
      fail((err as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <Dialog close={() => !busy && close()}>
      <form
        className="hub-form"
        onSubmit={(ev) => {
          ev.preventDefault();
          submit();
        }}
      >
        <h2>
          {e.id
            ? "Edytuj termin"
            : e.meet
              ? "Nowe spotkanie"
              : "Nowe wydarzenie"}
        </h2>
        <small>
          {session.demo
            ? "Demo · zapis tylko w tej przeglądarce, bez zaproszeń i linku Meet."
            : "Google Calendar · " + session.user!.email}
        </small>
        <label>
          Tytuł
          <input
            data-autofocus
            required
            maxLength={200}
            value={e.title}
            onChange={(v) => change({ title: v.target.value })}
            placeholder="np. Omówienie wyników SEO"
          />
        </label>
        <label>
          Klient
          <select
            value={e.client || 0}
            onChange={(v) => change({ client: +v.target.value })}
          >
            <option value={0}>Bez klienta</option>
            {projects.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <div className="pair">
          <label>
            Początek
            <input
              required
              type="datetime-local"
              value={e.start}
              onChange={(v) => {
                const start = v.target.value;
                change({
                  start,
                  ...(start && start >= e.end
                    ? { end: stamp(new Date(Date.parse(start) + 3600000)) }
                    : {}),
                });
              }}
            />
          </label>
          <label>
            Koniec
            <input
              required
              type="datetime-local"
              value={e.end}
              onChange={(v) => change({ end: v.target.value })}
            />
          </label>
        </div>
        {!e.id && (
          <>
            <label>
              Goście
              <input
                placeholder="Adresy e-mail po przecinku"
                value={e.guests || ""}
                onChange={(v) => change({ guests: v.target.value })}
              />
            </label>
            <label className="row">
              <input
                type="checkbox"
                checked={e.meet}
                onChange={(v) => change({ meet: v.target.checked })}
              />
              Dodaj Google Meet
            </label>
          </>
        )}
        {!session.demo && (
          <small>
            Zmiany w kalendarzu zostaną wysłane do zaproszonych osób.
          </small>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="split">
          {e.id ? (
            <button
              className="link"
              type="button"
              disabled={busy}
              onClick={() => submit(true)}
            >
              Usuń
            </button>
          ) : (
            <span />
          )}
          <button disabled={busy || !e.title.trim()} className="btn primary">
            {busy
              ? "Zapisywanie…"
              : !session.demo && !linked(session, "calendar")
                ? "Połącz i zapisz"
                : !session.demo && e.guests
                  ? "Zapisz i wyślij zaproszenia"
                  : "Zapisz"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
type Props = Common & {
  cid: number;
  openTask: (k: Partial<Task>) => void;
  addClient: () => void;
  navigate: (path: string) => void;
  t: T;
  lang: Lang;
};
export function Hub(
  p: Props & { create: RefObject<((kind: CreateKind) => void) | null> },
) {
  const { session, projects, cid, t } = p;
  const [menu, toggle] = useState(false),
    [edit, set] = useState<Entry>(),
    [result, show] = useState<{ day: string; url?: string }>();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    prepareGoogle(session);
    function dismiss(e: Event) {
      if (!box.current?.contains(e.target as Node)) toggle(false);
    }
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") toggle(false);
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", key);
    };
  }, []);
  const label = t("Utwórz", "Create", "Crear", "Erstellen", "Creează");
  function create(kind: CreateKind) {
    toggle(false);
    if (kind !== "task") set(blank(kind === "meeting", cid));
    else if (projects.length)
      p.openTask({ client: cid || projects[0].id, status: 0 });
    else p.addClient();
  }
  useEffect(() => {
    p.create.current = create;
    return () => {
      p.create.current = null;
    };
  });
  return (
    <>
      <div ref={box} className="quick-hub">
        <button
          className="btn primary"
          aria-expanded={menu}
          aria-label={label}
          onClick={() => toggle(!menu)}
        >
          <Plus size={18} />
          <span>{label}</span>
          <ChevronDown size={14} />
        </button>
        {menu && (
          <div className="card hub-menu">
            <button onClick={() => create("meeting")}>
              <Video />
              {t("Spotkanie", "Meeting", "Reunión", "Besprechung", "Întâlnire")}
              <kbd aria-hidden="true">{createShortcut("meeting")}</kbd>
            </button>
            <button onClick={() => create("task")}>
              <ListChecks />
              {projects.length
                ? t("Zadanie", "Task", "Tarea", "Aufgabe", "Sarcină")
                : "Najpierw dodaj klienta"}
              <kbd aria-hidden="true">{createShortcut("task")}</kbd>
            </button>
            <button onClick={() => create("event")}>
              <CalendarDays />
              {t("Wydarzenie", "Event", "Evento", "Termin", "Eveniment")}
              <kbd aria-hidden="true">{createShortcut("event")}</kbd>
            </button>
          </div>
        )}
      </div>
      {edit && (
        <Editor
          {...p}
          initial={edit}
          close={() => set(undefined)}
          done={(day, url) => {
            set(undefined);
            show({ day, url });
          }}
        />
      )}
      {result && (
        <Dialog close={() => show(undefined)}>
          <div className="hub-form">
            <h2>Zapisano w kalendarzu</h2>
            {result.url?.startsWith("https://meet.google.com/") && (
              <a href={result.url} target="_blank" rel="noreferrer">
                Dołącz do Google Meet
              </a>
            )}
            <button
              className="btn primary"
              onClick={() => {
                show(undefined);
                p.navigate("calendar/" + result.day);
              }}
            >
              Otwórz kalendarz
            </button>
          </div>
        </Dialog>
      )}
      <Messenger {...p} />
    </>
  );
}

export function Calendar({
  session,
  projects,
  tasks,
  openTask,
  initial,
}: Common & { tasks: Task[]; openTask: (k: Task) => void; initial: string }) {
  const [day, pick] = useState(() =>
    /^\d{4}-\d\d-\d\d$/.test(initial) && Number.isFinite(+asDate(initial))
      ? initial
      : iso(),
  );
  const [events, set] = useState<Entry[]>([]),
    [error, fail] = useState(""),
    [edit, show] = useState<Entry>(),
    [refresh, bump] = useState(0),
    [busy, wait] = useState(false);
  const first = day.slice(0, 7) + "-01",
    start = shift(first, -((asDate(first).getDay() + 6) % 7)),
    end = shift(start, 42);
  const dates = Array.from({ length: 42 }, (_, i) => shift(start, i));
  const connected = session.demo || linked(session, "calendar");
  async function load() {
    if (session.demo) return saved(session);
    const time = (d: string) => new Date(d + "T00:00").toISOString();
    const params = new URLSearchParams({
      timeMin: time(start),
      timeMax: time(end),
      singleEvents: "true",
      orderBy: "startTime",
      maxResults: "250",
    });
    const result = await call<{ items?: GEvent[] }>(
      session,
      "calendar",
      root + "?" + params,
    );
    return (result.items || []).map(entry);
  }
  useEffect(() => {
    let current = true;
    function update() {
      bump((n) => n + 1);
    }
    window.addEventListener("agenda-change", update);
    set([]);
    if (connected) {
      wait(true);
      load()
        .then((rows) => {
          if (current) set(rows);
        })
        .catch((e) => {
          if (current) fail(e.message);
        })
        .finally(() => {
          if (current) wait(false);
        });
    }
    return () => {
      current = false;
      window.removeEventListener("agenda-change", update);
    };
  }, [first, refresh]);
  function list(d: string) {
    return events
      .filter((e) => e.start.slice(0, 10) <= d && e.end > d + "T00:00")
      .sort((a, b) => a.start.localeCompare(b.start));
  }
  function due(d: string) {
    return tasks.filter((k) => k.due === d && k.owner === session.user!.email);
  }
  const move = (n: number) => {
    const d = asDate(first);
    d.setMonth(d.getMonth() + n);
    pick(iso(d));
  };
  return (
    <>
      <header>
        <div>
          <h1>Kalendarz</h1>
          <small>
            {session.demo
              ? "Demo · wydarzenia lokalne"
              : "Google Calendar · kalendarz główny"}
          </small>
        </div>
        <button
          className="btn"
          disabled={busy}
          onClick={async () => {
            fail("");
            wait(true);
            try {
              set(await load());
            } catch (e) {
              fail((e as Error).message);
            } finally {
              wait(false);
            }
          }}
        >
          <RefreshCw size={15} />
          {connected ? "Odśwież" : "Połącz Google Calendar"}
        </button>
      </header>
      {error && <p className="error">{error}</p>}
      <div className="agenda-layout">
        <section className="card">
          <div className="split">
            <h2>
              {asDate(day).toLocaleDateString("pl", {
                month: "long",
                year: "numeric",
              })}
            </h2>
            <div className="row">
              <button onClick={() => move(-1)} aria-label="Poprzedni miesiąc">
                <ChevronLeft />
              </button>
              <button className="link" onClick={() => pick(iso())}>
                Dzisiaj
              </button>
              <button onClick={() => move(1)} aria-label="Następny miesiąc">
                <ChevronRight />
              </button>
            </div>
          </div>
          <div className="agenda-grid">
            {["Pn", "Wt", "Śr", "Cz", "Pt", "So", "Nd"].map((x) => (
              <small key={x}>{x}</small>
            ))}
            {dates.map((d) => {
              const rows = list(d),
                items = due(d);
              return (
                <button
                  key={d}
                  aria-label={d}
                  aria-pressed={day === d}
                  data-off={first.slice(0, 7) !== d.slice(0, 7)}
                  aria-current={d === iso() ? "date" : undefined}
                  onClick={() => pick(d)}
                >
                  <b>{Number(d.slice(8))}</b>
                  {rows.length > 0 && (
                    <span>
                      {rows[0].title}
                      {rows.length > 1 && " +" + (rows.length - 1)}
                    </span>
                  )}
                  {items.length > 0 && <span>Zadania · {items.length}</span>}
                </button>
              );
            })}
          </div>
        </section>
        <section className="card hub-form">
          <div className="split">
            <h2>
              {asDate(day).toLocaleDateString("pl", {
                weekday: "long",
                day: "numeric",
                month: "long",
              })}
            </h2>
            <button className="link" onClick={() => show(blank(false, 0, day))}>
              <Plus size={15} />
              Dodaj
            </button>
          </div>
          {!list(day).length && !due(day).length && (
            <small>Brak terminów na ten dzień.</small>
          )}
          {list(day).map((e) => (
            <div key={e.id} className="agenda-item">
              <small>
                {e.allDay
                  ? "Cały dzień"
                  : e.start.slice(11) + " – " + e.end.slice(11)}{" "}
                · {projects.find((c) => c.id === e.client)?.name || "Kalendarz"}
              </small>
              <b>{e.title}</b>
              <div className="row">
                {e.url?.startsWith("https://meet.google.com/") && (
                  <a
                    className="link"
                    href={e.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Dołącz do Meet
                  </a>
                )}
                {e.link?.startsWith("https://") && (
                  <a
                    className="link"
                    href={e.link}
                    rel="noreferrer"
                    target="_blank"
                  >
                    Google
                  </a>
                )}
                {!e.allDay && (
                  <button className="link" onClick={() => show(e)}>
                    Edytuj
                  </button>
                )}
              </div>
            </div>
          ))}
          {due(day).map((k) => (
            <button
              key={k.id}
              className="personal-line"
              onClick={() => openTask(k)}
            >
              <ListChecks size={17} />
              {k.title}
            </button>
          ))}
        </section>
      </div>
      {edit && (
        <Editor
          session={session}
          projects={projects}
          initial={edit}
          close={() => show(undefined)}
          done={(d) => {
            show(undefined);
            pick(d);
          }}
        />
      )}
    </>
  );
}

function Messenger({ session, projects, cid, t, lang }: Props) {
  const [visible, toggle] = useState(false),
    [project, select] = useState(cid || projects[0]?.id),
    [google, mode] = useState(false);
  const current = projects.find((c) => c.id === project) || projects[0];
  return (
    <>
      <button
        className="circle hub-chat"
        aria-label="Komunikator"
        aria-expanded={visible}
        onClick={() => toggle(!visible)}
      >
        <MessagesSquare size={18} />
      </button>
      {visible && (
        <section className="card chat-dock" data-lenis-prevent>
          <div className="split">
            <div className="personal-switch">
              <button aria-pressed={!google} onClick={() => mode(false)}>
                Projekty
              </button>
              <button aria-pressed={google} onClick={() => mode(true)}>
                Google Chat
              </button>
            </div>
            <div className="row">
              <button aria-label="Minimalizuj" onClick={() => toggle(false)}>
                <Minus size={17} />
              </button>
              <button
                aria-label="Zamknij rozmowę"
                onClick={() => {
                  toggle(false);
                  mode(false);
                  select(cid || projects[0]?.id);
                }}
              >
                <X size={17} />
              </button>
            </div>
          </div>
          {google ? (
            <SpaceChat session={session} />
          ) : current ? (
            <>
              <select
                aria-label="Kanał projektu"
                value={current.id}
                onChange={(e) => select(+e.target.value)}
              >
                {projects.map((c) => (
                  <option key={c.id} value={c.id}>
                    # {c.name}
                  </option>
                ))}
              </select>
              <Chat
                key={current.id}
                initialChannel="team"
                cid={current.id}
                external={false}
                t={t}
                lang={lang}
              />
            </>
          ) : (
            <small>Brak projektów</small>
          )}
        </section>
      )}
    </>
  );
}
type Space = { name: string; displayName?: string; spaceType: string };
type Message = {
  name: string;
  text?: string;
  sender?: { displayName?: string };
  createTime: string;
};
function SpaceChat({ session }: { session: Session }) {
  const [spaces, set] = useState<Space[]>(),
    [space, select] = useState(""),
    [messages, read] = useState<Message[]>([]),
    [text, write] = useState(""),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  async function run(fn: () => Promise<void>) {
    wait(true);
    fail("");
    try {
      await fn();
    } catch (err) {
      fail((err as Error).message);
    } finally {
      wait(false);
    }
  }
  async function refresh() {
    const res = await call<{ messages?: Message[] }>(
      session,
      "chat",
      "v1/" + space + "/messages?pageSize=30&orderBy=createTime%20desc",
    );
    read((res.messages || []).reverse());
  }
  useEffect(() => {
    read([]);
    write("");
    if (space) run(refresh);
  }, [space]);
  useEffect(() => {
    if (!space || error || busy) return;
    const id = setInterval(() => {
      if (!document.hidden && linked(session, "chat")) run(refresh);
    }, 60000);
    return () => clearInterval(id);
  }, [space, busy, error]);
  useEffect(() => {
    if (end.current) end.current.scrollTop = end.current.scrollHeight;
  }, [messages]);
  return (
    <>
      {session.demo ? (
        <small>
          Google Chat wymaga konta Google. W demo skorzystaj z kanałów
          projektów.
        </small>
      ) : !spaces ? (
        <button
          disabled={busy}
          className="btn"
          onClick={() =>
            run(async () => {
              const result = await call<{ spaces?: Space[] }>(
                session,
                "chat",
                "v1/spaces?pageSize=100",
              );
              set(result.spaces || []);
              select(result.spaces?.[0]?.name || "");
            })
          }
        >
          Połącz Google Chat
        </button>
      ) : !space ? (
        <small>Brak dostępnych rozmów.</small>
      ) : (
        <>
          <div className="row">
            <select
              disabled={busy}
              aria-label="Rozmowa"
              value={space}
              onChange={(e) => select(e.target.value)}
            >
              {spaces.map((s) => (
                <option key={s.name} value={s.name}>
                  {s.displayName || "Rozmowa · " + s.name.split("/")[1]}
                </option>
              ))}
            </select>
            <button
              disabled={busy}
              aria-label="Odśwież rozmowę"
              onClick={() => run(refresh)}
            >
              <RefreshCw size={17} />
            </button>
          </div>
          <div ref={end} className="space-list">
            {messages.map((m) => (
              <p key={m.name}>
                <small>
                  {m.sender?.displayName} ·{" "}
                  {new Date(m.createTime).toLocaleString("pl")}
                </small>
                {m.text || "Załącznik"}
              </p>
            ))}
          </div>
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              if (text.trim() && !busy)
                run(async () => {
                  await call(session, "chat", "v1/" + space + "/messages", {
                    text: text.trim(),
                  });
                  write("");
                  await refresh();
                });
            }}
          >
            <input
              placeholder="Wiadomość w Google Chat"
              maxLength={4000}
              value={text}
              onChange={(e) => write(e.target.value)}
            />
            <button disabled={busy} aria-label="Wyślij">
              <Send size={17} />
            </button>
          </form>
        </>
      )}
      {error && <small role="alert">{error}</small>}
    </>
  );
}
