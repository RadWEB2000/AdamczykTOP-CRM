import { useEffect, useState } from "react";
import { CalendarClock, Mail, RefreshCw, Video } from "lucide-react";
import type { Client, Lang, Session, T } from "./model";

type Source = "mail" | "calendar";
type Item = {
  title: string;
  detail: string;
  url?: string;
  meet?: boolean;
  at: number;
};
type Token = { access_token: string; expires_in: number; error?: string };
type Identity = {
  initTokenClient: (options: {
    client_id: string;
    scope: string;
    login_hint: string;
    include_granted_scopes: boolean;
    callback: (token: Token) => void;
    error_callback: () => void;
  }) => { requestAccessToken: () => void };
};
export function identity(): Identity | undefined {
  return (window as Window & { google?: { accounts: { oauth2: Identity } } })
    .google?.accounts.oauth2;
}

// Keep employee grants out of CRM storage and API requests.
export const grants = new Map<string, { token: string; until: number }>();
async function google<T>(url: string, token: string): Promise<T> {
  const res = await fetch(url, {
    headers: { Authorization: "Bearer " + token },
    redirect: "error",
  });
  if (!res.ok) throw Error(String(res.status));
  return res.json();
}

async function calendar(token: string, lang: Lang): Promise<Item[]> {
  const params = new URLSearchParams({
    singleEvents: "true",
    orderBy: "startTime",
    timeMin: new Date().toISOString(),
    maxResults: "12",
    fields:
      "items(summary,start,htmlLink,hangoutLink,status,attendees(self,responseStatus))",
  });
  type Event = {
    summary?: string;
    start: { dateTime?: string; date?: string };
    htmlLink: string;
    hangoutLink?: string;
    status: string;
    attendees?: { self: boolean; responseStatus: string }[];
  };
  const data = await google<{ items?: Event[] }>(
    "https://www.googleapis.com/calendar/v3/calendars/primary/events?" + params,
    token,
  );
  return (data.items || [])
    .filter(
      (e) =>
        e.status !== "cancelled" &&
        !e.attendees?.some((a) => a.self && a.responseStatus === "declined"),
    )
    .map((e) => {
      const date = new Date(e.start.dateTime || e.start.date + "T00:00:00");
      const meet = e.hangoutLink?.startsWith("https://meet.google.com/");
      return {
        title: e.summary || "Google Calendar",
        detail: date.toLocaleString(lang, {
          day: "numeric",
          month: "short",
          ...(e.start.dateTime
            ? ({ hour: "2-digit", minute: "2-digit" } as const)
            : {}),
        }),
        at: +date,
        meet,
        url: meet ? e.hangoutLink : e.htmlLink,
      };
    });
}

async function mail(
  token: string,
  addresses: string[],
  email: string,
): Promise<Item[]> {
  const base = "https://gmail.googleapis.com/gmail/v1/users/me/messages";
  const ids = new Set<string>();
  for (let i = 0; i < addresses.length; i += 20) {
    const from = addresses
      .slice(i, i + 20)
      .map((a) => "from:" + a)
      .join(" ");
    const params = new URLSearchParams({
      q: "in:inbox is:unread {" + from + "}",
      maxResults: "10",
      fields: "messages(id)",
    });
    const result = await google<{ messages?: { id: string }[] }>(
      base + "?" + params,
      token,
    );
    result.messages?.forEach((m) => ids.add(m.id));
  }
  const rows: Item[] = [];
  const queue = Array.from(ids);
  while (queue.length) {
    await Promise.all(
      queue.splice(0, 5).map(async (id) => {
        const result = await google<{
          internalDate: string;
          payload: { headers: { name: string; value: string }[] };
        }>(
          base +
            "/" +
            encodeURIComponent(id) +
            "?format=metadata&metadataHeaders=Subject&metadataHeaders=From&fields=internalDate,payload(headers)",
          token,
        );
        const header = (name: string) =>
          result.payload.headers.find((h) => h.name.toLowerCase() === name)
            ?.value || "";
        const sender = header("from");
        const address = (sender.match(/<([^<>]+)>\s*$/)?.[1] || sender)
          .trim()
          .toLowerCase();
        if (addresses.includes(address))
          rows.push({
            title: header("subject") || "Gmail",
            detail: address,
            at: +result.internalDate,
            url:
              "https://mail.google.com/mail/u/?authuser=" +
              encodeURIComponent(email) +
              "#inbox/" +
              encodeURIComponent(id),
          });
      }),
    );
  }
  return rows.sort((a, b) => b.at - a.at).slice(0, 10);
}

type Props = {
  source: Source;
  session: Session;
  clients: Client[];
  t: T;
  lang: Lang;
};
export function useGoogleAgenda({ source, session, clients, t, lang }: Props) {
  const email = session.user!.email;
  const isMail = source === "mail";
  const key = email + "/" + source;
  const [ready, setReady] = useState(!!identity());
  const [failure, fail] = useState(false);
  const [busy, wait] = useState(false);
  const [rows, set] = useState<Item[]>();
  const [version, refresh] = useState(0);
  const [demoStart] = useState(Date.now);
  useEffect(() => {
    if (isMail) return;
    const changed = () => refresh((n) => n + 1);
    window.addEventListener("agenda-change", changed);
    return () => window.removeEventListener("agenda-change", changed);
  }, [isMail]);
  const contacts = Array.from(
    new Set(
      clients
        .map((c) => c.email.toLowerCase())
        .filter((a) => /^[\w.+-]+@[\w.-]+$/.test(a)),
    ),
  )
    .sort()
    .join(",");
  useEffect(() => {
    if (session.demo) return;
    const timer = setInterval(() => {
      if (!document.hidden && grants.has(key)) refresh((n) => n + 1);
    }, 300000);
    return () => clearInterval(timer);
  }, [key, session.demo]);
  useEffect(() => {
    if (session.demo || !session.googleId || identity()) return;
    let script = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]',
    );
    if (!script) {
      script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      document.head.append(script);
    }
    const done = () => setReady(!!identity());
    done();
    const error = () => fail(true);
    script.addEventListener("load", done);
    script.addEventListener("error", error);
    return () => {
      script.removeEventListener("load", done);
      script.removeEventListener("error", error);
    };
  }, []);
  useEffect(() => {
    if (session.demo || (isMail && !contacts)) return;
    const grant = grants.get(key);
    if (!grant || grant.until <= Date.now()) {
      grants.delete(key);
      set(undefined);
      wait(false);
      return;
    }
    let current = true;
    wait(true);
    fail(false);
    (isMail
      ? mail(grant.token, contacts.split(","), email)
      : calendar(grant.token, lang)
    )
      .then((items) => {
        if (current) set(items);
      })
      .catch(() => {
        if (current) {
          grants.delete(key);
          set(undefined);
          fail(true);
        }
      })
      .finally(() => {
        if (current) wait(false);
      });
    return () => {
      current = false;
    };
  }, [key, contacts, version, lang]);
  function connect() {
    const oauth = identity();
    if (!oauth) return;
    const error = () => {
      fail(true);
      wait(false);
    };
    fail(false);
    wait(true);
    try {
      oauth
        .initTokenClient({
          client_id: session.googleId,
          login_hint: email,
          include_granted_scopes: false,
          scope:
            "openid email https://www.googleapis.com/auth/" +
            (isMail ? "gmail.readonly" : "calendar.events.readonly"),
          error_callback: error,
          callback: async (r) => {
            if (r.error || !r.access_token) return error();
            try {
              const account = await google<{ email: string }>(
                "https://www.googleapis.com/oauth2/v3/userinfo",
                r.access_token,
              );
              if (account.email.toLowerCase() !== email.toLowerCase())
                return error();
              grants.set(key, {
                token: r.access_token,
                until: Date.now() + r.expires_in * 1000 - 30000,
              });
              refresh((n) => n + 1);
            } catch {
              error();
            }
          },
        })
        .requestAccessToken();
    } catch {
      error();
    }
  }
  const sample: Item[] = clients.slice(0, 2).map((client, i) => {
    const date = new Date(demoStart + (i + 1) * 3600000);
    return {
      title: isMail
        ? i
          ? t(
              "Akceptacja treści",
              "Content approval",
              "Aprobación",
              "Freigabe",
              "Aprobare",
            )
          : t(
              "Uwagi do audytu",
              "Audit notes",
              "Notas de auditoría",
              "Audit-Feedback",
              "Observații audit",
            )
        : client.name + " · SEO",
      at: +date,
      meet: !isMail,
      detail: isMail
        ? client.email
        : date.toLocaleString(lang, {
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
          }),
    };
  });
  const saved: Item[] =
    session.demo && !isMail
      ? JSON.parse(localStorage.getItem("agenda." + email) || "[]")
          .filter((e: { start: string }) => Date.parse(e.start) > Date.now())
          .map((e: { start: string; title: string; meet: boolean }) => ({
            at: Date.parse(e.start),
            title: e.title,
            meet: e.meet,
            detail: new Date(e.start).toLocaleString(lang, {
              dateStyle: "short",
              timeStyle: "short",
            }),
          }))
      : [];
  const items =
    isMail && !contacts
      ? []
      : session.demo
        ? [...saved, ...sample].sort((a, b) => a.at - b.at)
        : rows;

  const sourceName = isMail ? "Gmail" : "Google Calendar";
  const refreshButton = rows && (!isMail || contacts) && (
    <button
      className="plain"
      disabled={busy}
      aria-label={
        t("Odśwież", "Refresh", "Actualizar", "Aktualisieren", "Actualizează") +
        " " +
        sourceName
      }
      onClick={() => refresh((n) => n + 1)}
    >
      <RefreshCw size={16} />
    </button>
  );
  const list = (
    <>
      {isMail && !contacts ? (
        <p>
          {t(
            "Brak adresów klientów.",
            "No client addresses.",
            "Sin direcciones.",
            "Keine Kundenadressen.",
            "Nu există adrese.",
          )}
        </p>
      ) : (
        <>
          {failure && (
            <p role="alert">
              {t(
                "Nie udało się połączyć. Sprawdź konto i uprawnienia.",
                "Check your account and permissions.",
                "Comprueba tu cuenta y permisos.",
                "Konto und Rechte prüfen.",
                "Verifică contul și permisiunile.",
              )}
            </p>
          )}
          {!items && (
            <button
              className="btn google-connect"
              disabled={!ready || busy || !session.googleId}
              onClick={connect}
            >
              {busy
                ? "…"
                : t(
                    "Połącz",
                    "Connect",
                    "Conectar",
                    "Verbinden",
                    "Conectează",
                  ) +
                  " " +
                  sourceName}
            </button>
          )}
          {!isMail && items && !items.length && (
            <p>
              {t(
                "Brak nadchodzących spotkań.",
                "No upcoming meetings.",
                "Sin reuniones próximas.",
                "Keine anstehenden Termine.",
                "Nicio întâlnire viitoare.",
              )}
            </p>
          )}
          {items?.map((row, i) => {
            const Icon = isMail ? Mail : row.meet ? Video : CalendarClock;
            const info = (
              <>
                <Icon size={17} />
                <span className="grow">
                  <b>{row.title}</b>
                  <small>
                    {row.detail}
                    {row.meet ? " · Meet" : ""}
                    {isMail && session.demo && " · Demo"}
                  </small>
                </span>
              </>
            );
            return row.url?.startsWith("https://") ? (
              <a
                key={i}
                className="personal-line"
                href={row.url}
                target="_blank"
                rel="noreferrer"
              >
                {info}
              </a>
            ) : (
              <div key={i} className="personal-line">
                {info}
              </div>
            );
          })}
        </>
      )}
    </>
  );
  return { list, refreshButton, count: items?.length ?? 0 };
}
