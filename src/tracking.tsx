import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Check,
  ChevronDown,
  Clock3,
  History,
  Pencil,
  Play,
  Plus,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { api, message, type Lang, type T, type Task } from "./model";

type Active = { id: number; task: number; started: number; mine: boolean };
type Log = {
  id: number;
  name: string;
  person: number;
  mine: boolean;
  started: number;
  duration: number | null;
};
type Snapshot = {
  totals: Record<number, number>;
  active: Active[];
  now: number;
};
type Tracker = {
  t: T;
  lang: Lang;
  offset: number;
  running?: Active;
  busy: boolean;
  version: number;
  totals: Record<number, number>;
  active: Map<number, Active[]>;
  mutate: (url: string, body?: unknown, method?: string) => Promise<boolean>;
};
const Context = createContext<Tracker | null>(null);
export function useTracker() {
  const value = useContext(Context);
  if (!value) throw Error("Missing TimeProvider");
  return value;
}
const signal = "crm.timer.changed";
export function TimeProvider({
  t,
  lang,
  children,
  external,
  version,
  onError,
}: {
  t: T;
  lang: Lang;
  children: ReactNode;
  external: boolean;
  version: number;
  onError: (e: unknown) => void;
}) {
  const [snapshot, store] = useState<Snapshot>(),
    [busy, wait] = useState(false),
    [revision, reload] = useState(0);
  const sequence = useRef(0),
    mutation = useRef(false),
    error = useRef(onError);
  error.current = onError;
  const refresh = useCallback(async () => {
    if (external) return;
    const seq = ++sequence.current;
    try {
      const res = await api<Snapshot>("time");
      if (seq === sequence.current) {
        store({ ...res, now: res.now - Date.now() });
        reload((n) => n + 1);
      }
    } catch (e) {
      if (seq === sequence.current) error.current(e);
    }
  }, [external]);
  useEffect(() => {
    if (external) return;
    refresh();
    const visible = () => {
      if (!document.hidden) refresh();
    };
    const update = (e: StorageEvent) => {
      if (e.key === signal) visible();
    };
    const timer = setInterval(visible, 30000);
    window.addEventListener("focus", visible);
    window.addEventListener("storage", update);
    return () => {
      ++sequence.current;
      clearInterval(timer);
      window.removeEventListener("focus", visible);
      window.removeEventListener("storage", update);
    };
  }, [refresh, version, external]);
  if (external) return <>{children}</>;
  async function mutate(url: string, body?: unknown, method = "POST") {
    if (mutation.current) return false;
    mutation.current = true;
    wait(true);
    try {
      await api("time/" + url, body, method);
      localStorage.setItem(signal, String(Date.now()));
      await refresh();
      return true;
    } catch (e) {
      error.current(e);
      await refresh();
      return false;
    } finally {
      wait(false);
      mutation.current = false;
    }
  }
  const active = new Map<number, Active[]>();
  for (const entry of snapshot?.active || []) {
    if (!active.has(entry.task)) active.set(entry.task, []);
    active.get(entry.task)!.push(entry);
  }
  return (
    <Context.Provider
      value={{
        t,
        lang,
        version: revision,
        offset: snapshot?.now ?? 0,
        active,
        totals: snapshot?.totals || {},
        running: snapshot?.active.find((e) => e.mine),
        busy: busy || !snapshot,
        mutate,
      }}
    >
      {children}
    </Context.Provider>
  );
}

export function formatTime(ms: number) {
  const seconds = Math.floor(Math.max(0, ms) / 1000);
  return [
    Math.floor(seconds / 3600),
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
function Duration({
  base = 0,
  live = [],
}: {
  base?: number;
  live?: { started: number }[];
}) {
  const { offset } = useTracker();
  const [, tick] = useState(0);
  useEffect(() => {
    if (!live.length) return;
    const timer = setInterval(() => tick((v) => v + 1), 1000);
    return () => clearInterval(timer);
  }, [live.length]);
  const now = Date.now() + offset;
  return (
    <span className="duration">
      {formatTime(
        base + live.reduce((sum, r) => sum + Math.max(0, now - r.started), 0),
      )}
    </span>
  );
}
const stopText = (t: T) =>
  t(
    "Zatrzymaj licznik",
    "Stop timer",
    "Detener temporizador",
    "Timer stoppen",
    "Oprește cronometrul",
  );
const timeText = (t: T) =>
  t(
    "Czas pracy",
    "Time tracked",
    "Tiempo registrado",
    "Arbeitszeit",
    "Timp lucrat",
  );
const startText = (t: T) =>
  t(
    "Uruchom licznik",
    "Start timer",
    "Iniciar temporizador",
    "Timer starten",
    "Pornește cronometrul",
  );

export function ActiveTimer({
  tasks,
  open,
}: {
  tasks: Task[];
  open: (item: Task) => void;
}) {
  const { running, mutate, t, busy } = useTracker();
  if (!running) return null;
  const task = tasks.find((k) => k.id === running.task);
  return (
    <div className="active-timer">
      <button
        type="button"
        className="current-session"
        title={task?.title}
        disabled={!task}
        onClick={() => task && open(task)}
      >
        <i />
        <span className="active-title">{task?.title}</span>
        <Duration live={[running]} />
      </button>
      <button
        type="button"
        className="stop-session"
        aria-label={stopText(t)}
        title={stopText(t)}
        disabled={busy}
        onClick={() => mutate(running.task + "/stop", { entry: running.id })}
      >
        <Square fill="currentColor" size={11} />
      </button>
    </div>
  );
}

export function TaskTime({ id }: { id: number }) {
  const { active, totals, running, t } = useTracker();
  return (
    <small
      className={"ticket-time" + (running?.task === id ? " timing" : "")}
      title={timeText(t)}
    >
      <Clock3 size={14} role="img" aria-label={timeText(t)} />
      <Duration base={totals[id]} live={active.get(id)} />
    </small>
  );
}

function TaskTimer({ id }: { id: number }) {
  const { running, mutate, busy, t } = useTracker();
  const on = running?.task === id;
  const label = on ? stopText(t) : startText(t);
  const title =
    !on && running
      ? t(
          "Przełącz licznik na to zadanie",
          "Switch timer to this task",
          "Cambiar a esta tarea",
          "Timer wechseln",
          "Schimbă sarcina",
        )
      : label;
  return (
    <button
      type="button"
      className={"timer-button" + (on ? " timing" : "")}
      disabled={busy}
      title={title}
      aria-label={label}
      onClick={() =>
        on ? mutate(id + "/stop", { entry: running.id }) : mutate(id + "/start")
      }
    >
      {on ? (
        <Square size={11} fill="currentColor" />
      ) : (
        <Play size={12} fill="currentColor" />
      )}
      {label}
    </button>
  );
}

function parseSeconds(value: string) {
  const parts = value.trim().split(":");
  if (!/^\d{1,6}(:[0-5]\d){0,2}$/.test(value.trim())) return 0;
  const [first, second = 0, third = 0] = parts.map(Number);
  const seconds =
    parts.length === 1 ? first * 60 : first * 3600 + second * 60 + third;
  return seconds <= 31536000 ? seconds : 0;
}

export function TimePanel({ id }: { id: number }) {
  const { t, lang, active, running, totals, mutate, busy, version } =
    useTracker();
  const [expanded, toggle] = useState(false),
    [entries, set] = useState<Log[]>([]),
    [error, fail] = useState("");
  const [edit, select] = useState<number | null>(null),
    [value, type] = useState("");
  const seconds = parseSeconds(value);
  const add = t(
    "Dodaj czas",
    "Add time",
    "Añadir tiempo",
    "Zeit hinzufügen",
    "Adaugă timp",
  );
  const history = t("Historia", "History", "Historial", "Verlauf", "Istoric");
  useEffect(() => {
    if (!expanded) return;
    let current = true;
    api<Log[]>("time/" + id)
      .then((rows) => {
        if (current) {
          set(rows);
          fail("");
        }
      })
      .catch((e) => {
        if (current) fail(message(t, e));
      });
    return () => {
      current = false;
    };
  }, [id, expanded, version, lang]);
  async function apply() {
    if (!seconds || edit === null) return;
    if (
      await mutate(
        id + "/entries" + (edit ? "/" + edit : ""),
        { seconds },
        edit ? "PUT" : "POST",
      )
    ) {
      select(null);
      toggle(true);
    }
  }
  const people = new Map<number, { name: string; sum: number; live: Log[] }>();
  for (const entry of entries) {
    const total = people.get(entry.person) || {
      name: entry.name,
      sum: 0,
      live: [],
    };
    if (entry.duration === null) total.live.push(entry);
    else total.sum += entry.duration;
    people.set(entry.person, total);
  }
  return (
    <section className="tracking">
      <div className="split">
        <strong>
          <Clock3 size={15} />
          {timeText(t)}
        </strong>
        <Duration base={totals[id]} live={active.get(id)} />
      </div>
      <div className="time-actions">
        <TaskTimer id={id} />
        <button
          type="button"
          onClick={() => {
            type("");
            select(0);
          }}
        >
          <Plus size={14} />
          {add}
        </button>
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => toggle(!expanded)}
        >
          <History size={14} />
          {history}
          <ChevronDown size={12} />
        </button>
      </div>
      {running && running.task !== id && (
        <small>
          {t(
            "Start zatrzyma Twój poprzedni licznik.",
            "Starting stops your previous timer.",
            "Al iniciar se detendrá el temporizador anterior.",
            "Start stoppt den bisherigen Timer.",
            "Pornirea oprește cronometrul anterior.",
          )}
        </small>
      )}
      {edit !== null && (
        <div className="manual-time">
          <small>
            {t(
              "Podaj minuty lub GG:MM:SS",
              "Enter minutes or HH:MM:SS",
              "Minutos o HH:MM:SS",
              "Minuten oder HH:MM:SS",
              "Minute sau HH:MM:SS",
            )}
          </small>
          <div className="row">
            <input
              aria-label={add}
              autoFocus
              placeholder="30 / 00:30:00"
              value={value}
              onChange={(e) => type(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  apply();
                }
              }}
            />
            <button
              type="button"
              aria-label={t(
                "Zapisz czas",
                "Save time",
                "Guardar tiempo",
                "Zeit speichern",
                "Salvează timpul",
              )}
              disabled={!seconds || busy}
              onClick={apply}
            >
              <Check size={18} />
            </button>
            <button type="button" aria-label="×" onClick={() => select(null)}>
              <X size={17} />
            </button>
          </div>
        </div>
      )}
      {expanded && (
        <div className="time-history" data-lenis-prevent>
          {error ? (
            <small className="error">{error}</small>
          ) : (
            !entries.length && (
              <small>
                {t(
                  "Brak wpisów",
                  "No entries",
                  "Sin registros",
                  "Keine Einträge",
                  "Fără înregistrări",
                )}
              </small>
            )
          )}
          {Array.from(people).map(([person, s]) => (
            <div className="split time-person" key={person}>
              <b>{s.name}</b>
              <Duration base={s.sum} live={s.live} />
            </div>
          ))}
          {entries.map((r) => (
            <div key={r.id} className="time-entry">
              <span>
                {r.name}
                <small>
                  {new Date(r.started).toLocaleString(lang, {
                    dateStyle: "short",
                    timeStyle: "short",
                  })}
                </small>
              </span>
              <Duration
                base={r.duration ?? 0}
                live={r.duration === null ? [r] : []}
              />
              {r.mine && r.duration !== null && (
                <>
                  <button
                    type="button"
                    aria-label={t(
                      "Popraw czas",
                      "Edit time",
                      "Editar tiempo",
                      "Zeit bearbeiten",
                      "Editează timpul",
                    )}
                    onClick={() => {
                      type(formatTime(r.duration!));
                      select(r.id);
                    }}
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    aria-label={t(
                      "Usuń czas",
                      "Delete time",
                      "Eliminar tiempo",
                      "Zeit löschen",
                      "Șterge timpul",
                    )}
                    onClick={async () => {
                      if (
                        confirm(
                          t(
                            "Usunąć ten wpis czasu?",
                            "Delete this entry?",
                            "¿Eliminar el registro?",
                            "Eintrag löschen?",
                            "Ștergi înregistrarea?",
                          ),
                        ) &&
                        (await mutate(
                          id + "/entries/" + r.id,
                          undefined,
                          "DELETE",
                        ))
                      )
                        select(null);
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
