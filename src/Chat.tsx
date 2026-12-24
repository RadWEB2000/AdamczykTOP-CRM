import { useState, useEffect, useRef } from "react";
import { LockKeyhole, MessagesSquare, Send } from "lucide-react";
import { api, message, type T, type Comment, type Lang } from "./model";

type Props = {
  cid: number;
  external: boolean;
  t: T;
  lang: Lang;
  initialChannel?: Channel;
};
type Channel = "client" | "team";

export function Chat({ cid, external, t, lang, initialChannel }: Props) {
  const [channel, select] = useState<Channel>(initialChannel || "client");
  const [draft, setDraft] = useState({ team: "", client: "" });
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const [version, refresh] = useState(0);
  const team = channel === "team";
  const label = t("Czat", "Chat", "Chat", "Chat", "Chat");
  const internal = t("Wewnętrzny", "Internal", "Interno", "Intern", "Intern");
  const shared = t(
    "Z klientem",
    "Client",
    "Con cliente",
    "Mit Kunde",
    "Cu clientul",
  );
  return (
    <section className={"card thread chat" + (team ? " private" : "")}>
      <div className="split">
        <h2>{label}</h2>
        {!external && (
          <div className="chat-switch">
            <button
              aria-pressed={!team}
              disabled={busy}
              onClick={() => {
                select("client");
                fail("");
              }}
            >
              <MessagesSquare size={15} />
              {shared}
            </button>
            <button
              aria-pressed={team}
              disabled={busy}
              onClick={() => {
                select("team");
                fail("");
              }}
            >
              <LockKeyhole size={14} />
              {internal}
            </button>
          </div>
        )}
      </div>
      {!external && (
        <small>
          {team
            ? t(
                "Tylko dla zespołu firmy",
                "Company team only",
                "Solo equipo interno",
                "Nur für das Team",
                "Doar echipa firmei",
              )
            : t(
                "Klient widzi te wiadomości",
                "Visible to the client",
                "Visible para el cliente",
                "Für Kunden sichtbar",
                "Vizibil pentru client",
              )}
        </small>
      )}
      <Messages
        key={channel}
        {...{ cid, channel, version, t, lang, external }}
      />
      <form
        className="row"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy || !draft[channel].trim()) return;
          wait(true);
          fail("");
          try {
            await api("comments", {
              client: cid,
              body: draft[channel],
              channel,
            });
            setDraft({ ...draft, [channel]: "" });
            refresh((v) => v + 1);
          } catch (err) {
            fail(message(t, err));
          } finally {
            wait(false);
          }
        }}
      >
        <input
          required
          disabled={busy}
          maxLength={5000}
          value={draft[channel]}
          onChange={(e) => setDraft({ ...draft, [channel]: e.target.value })}
          placeholder={
            team
              ? t(
                  "Wiadomość wewnętrzna…",
                  "Internal message…",
                  "Mensaje interno…",
                  "Interne Nachricht…",
                  "Mesaj intern…",
                )
              : t(
                  "Napisz wiadomość…",
                  "Write a message…",
                  "Escribe un mensaje…",
                  "Nachricht schreiben…",
                  "Scrie un mesaj…",
                )
          }
        />
        <button
          className="btn primary"
          disabled={busy || !draft[channel].trim()}
          aria-label={t("Wyślij", "Send", "Enviar", "Senden", "Trimite")}
        >
          <Send size={17} />
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}

function Messages({
  external,
  cid,
  channel,
  version,
  t,
  lang,
}: Props & { channel: Channel; version: number }) {
  const [rows, set] = useState<Comment[]>(),
    [error, fail] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const nearEnd = useRef(true);
  const latest = useRef(0);
  useEffect(() => {
    const boxEl = box.current;
    const last = rows?.at(-1)?.id;
    const lastMessage = boxEl?.lastElementChild;
    if (external || !boxEl || !last || !lastMessage) return;
    let sent = false;
    let visible = false;
    function acknowledge() {
      if (sent || !visible || document.hidden || !boxEl) return;
      if (boxEl.scrollHeight - boxEl.scrollTop - boxEl.clientHeight > 5) return;
      sent = true;
      api("overview/read/" + last, {}).catch((err) => {
        sent = false;
        fail(message(t, err));
      });
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        acknowledge();
      },
      {
        rootMargin: "-70px 0px 0px",
      },
    );
    observer.observe(lastMessage);
    boxEl.addEventListener("scroll", acknowledge);
    document.addEventListener("visibilitychange", acknowledge);
    return () => {
      observer.disconnect();
      boxEl.removeEventListener("scroll", acknowledge);
      document.removeEventListener("visibilitychange", acknowledge);
    };
  }, [rows, external]);
  useEffect(() => {
    let current = true;
    let reading = false;
    async function read() {
      if (reading) return;
      reading = true;
      try {
        const data = await api<Comment[]>(
          "comments/" +
            cid +
            "?channel=" +
            channel +
            "&after=" +
            latest.current,
        );
        if (current) {
          const incoming = data
            .filter((row) => row.id > latest.current)
            .reverse();
          if (incoming.length) {
            latest.current = incoming[incoming.length - 1].id;
            set((old) => [...(old || []), ...incoming]);
          } else set((old) => old ?? []);
          fail("");
        }
      } catch (err) {
        if (current) fail(message(t, err));
      } finally {
        reading = false;
      }
    }
    nearEnd.current = true;
    read();
    const timer = setInterval(() => {
      if (!document.hidden) read();
    }, 5000);
    return () => {
      current = false;
      clearInterval(timer);
    };
  }, [cid, channel, version, lang]);
  useEffect(() => {
    const el = box.current;
    if (el && nearEnd.current) el.scrollTop = el.scrollHeight;
  }, [rows]);
  return (
    <div
      ref={box}
      className="messages"
      role="log"
      data-lenis-prevent
      onScroll={(e) => {
        const el = e.currentTarget;
        nearEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < 50;
      }}
    >
      {error && <p role="alert">{error}</p>}
      {rows?.length === 0 && (
        <small>
          {t(
            "Brak wiadomości",
            "No messages",
            "Sin mensajes",
            "Keine Nachrichten",
            "Nu există mesaje",
          )}
        </small>
      )}
      {rows?.map((r) => (
        <article key={r.id} className={r.mine ? "own" : ""}>
          <b>{r.author}</b> ·{" "}
          {new Date(r.created * 1000).toLocaleString(lang, {
            dateStyle: "short",
            timeStyle: "short",
          })}
          <p>{r.body}</p>
        </article>
      ))}
    </div>
  );
}
