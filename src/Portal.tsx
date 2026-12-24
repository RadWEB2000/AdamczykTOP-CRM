import { createPortal } from "react-dom";
import { useEffect, useState, type ReactNode } from "react";
import {
  BookOpen,
  ChartColumnIncreasing,
  CalendarDays,
  FileText,
  ShieldCheck,
  MessagesSquare,
  Mail,
  Plus,
  Pencil,
  Trash2,
  ArrowUpRight,
  Check,
  X,
  ChevronRight,
} from "lucide-react";
import {
  api,
  iso,
  monthLabel,
  message,
  type Client,
  type Decision,
  type T,
  type Lang,
} from "./model";
import { Dialog } from "./Dialog";
import { Reports } from "./reports";
import { Article } from "./forms";
import { Chat } from "./Chat";
import { ClientKnowledge } from "./ClientKnowledge";

type Contact = { email: string; name: string };
type Entry = { id: number; revision: number; body: string };
type Summary = Entry & { month: string };
type Proposal = Entry & { title: string; decision: Decision | null };
type Content = Proposal & { status: number; target: string; document: string };
type Overview = {
  service: Contact | null;
  specialist: Contact | null;
  summaries: Summary[];
  changes: Proposal[];
  articles: Omit<Content, "body" | "target" | "document">[];
};
type Props = {
  client: Client;
  external: boolean;
  t: T;
  lang: Lang;
  tab: string;
  portalMenu: HTMLElement | null;
  start?: string;
  change: (tab: string) => void;
  children: ReactNode;
};
type Modal =
  | { type: "summary"; row?: Summary }
  | { type: "propose" }
  | { type: "changes"; row: Proposal }
  | { type: "articles"; row: Content };

const approved = (t: T) =>
  t("Zaakceptowano", "Approved", "Aprobado", "Freigegeben", "Aprobat");
const pending = (t: T) =>
  t("Do akceptacji", "For review", "Por aprobar", "Zur Freigabe", "De aprobat");
const declined = (t: T) =>
  t("Brak zgody", "Declined", "Rechazado", "Abgelehnt", "Respins");
const returned = (t: T) =>
  t(
    "Do poprawy",
    "Needs changes",
    "Por corregir",
    "Zur Überarbeitung",
    "De corectat",
  );
const published = (t: T) =>
  t("Opublikowane", "Published", "Publicado", "Veröffentlicht", "Publicat");
const actions = (t: T) =>
  t(
    "Działania w miesiącu",
    "Monthly activity",
    "Actividad mensual",
    "Monatliche Aktivitäten",
    "Activitate lunară",
  );
const propose = (t: T) =>
  t(
    "Zaproponuj zmianę",
    "Propose a change",
    "Proponer cambio",
    "Änderung vorschlagen",
    "Propune o modificare",
  );
const add = (t: T) =>
  t(
    "Dodaj opis",
    "Add summary",
    "Añadir resumen",
    "Bericht hinzufügen",
    "Adaugă rezumat",
  );
const remove = (t: T) => t("Usuń", "Delete", "Eliminar", "Löschen", "Șterge");
const empty = (t: T) =>
  t(
    "Brak opisu działań w tym miesiącu.",
    "No summary for this month.",
    "No hay resumen para este mes.",
    "Kein Bericht für diesen Monat.",
    "Nu există rezumat pentru această lună.",
  );

function Contacts({ data, t }: { data: Overview; t: T }) {
  return (
    <section className="card contacts">
      <h2>
        {t("Twój zespół", "Your team", "Tu equipo", "Dein Team", "Echipa ta")}
      </h2>
      {(
        [
          ["Customer Service", data.service],
          [
            t(
              "Specjalista SEO",
              "SEO specialist",
              "Especialista SEO",
              "SEO-Spezialist",
              "Specialist SEO",
            ),
            data.specialist,
          ],
        ] as const
      ).map(([label, person]) => (
        <div className="row" key={label}>
          <span className="initials">
            {person?.name
              .split(" ")
              .slice(0, 2)
              .map((p) => p[0])
              .join("")
              .toUpperCase() || "—"}
          </span>
          <div className="grow">
            <small>{label}</small>
            {person ? (
              <>
                <strong>{person.name}</strong>
                <a className="link" href={"mailto:" + person.email}>
                  <Mail size={14} />
                  {person.email}
                </a>
              </>
            ) : (
              <span>
                {t(
                  "Nie przypisano",
                  "Unassigned",
                  "Sin asignar",
                  "Nicht zugewiesen",
                  "Nealocat",
                )}
              </span>
            )}
          </div>
        </div>
      ))}
    </section>
  );
}

export function Portal({
  client,
  external,
  t,
  lang,
  tab,
  portalMenu,
  start,
  change,
  children,
}: Props) {
  const [data, set] = useState<Overview>(),
    [error, fail] = useState("");
  const [modal, open] = useState<Modal>(),
    [busy, wait] = useState(false);
  const [staffTab, select] = useState(
    start === "team"
      ? "chat"
      : start && ["content", "changes", "chat"].includes(start)
        ? start
        : "activity",
  );
  const [month, choose] = useState("");
  const [version, refresh] = useState(0);
  const current = external ? tab : staffTab;
  const path = "portal/" + client.id;
  useEffect(() => {
    let active = true;
    api<Overview>(path)
      .then((rows) => {
        if (active) {
          set(rows);
        }
      })
      .catch((e) => {
        if (active) fail(message(t, e));
      });
    return () => {
      active = false;
    };
  }, [path, version, current]);
  function close() {
    open(undefined);
    fail("");
  }
  async function run(action: () => Promise<void>) {
    if (busy) return;
    wait(true);
    fail("");
    try {
      await action();
    } catch (e) {
      fail(message(t, e));
      if ((e as Error).message === "409" && modal?.type !== "summary") {
        open(undefined);
        refresh((v) => v + 1);
      }
    } finally {
      wait(false);
    }
  }
  function save(url: string, body?: unknown, method = "POST") {
    run(async () => {
      await api(path + "/" + url, body, method);
      if (modal?.type === "summary" && body) choose((body as Summary).month);
      close();
      refresh((v) => v + 1);
    });
  }
  const tabs = [
    [
      "",
      ChartColumnIncreasing,
      t("Wyniki", "Results", "Resultados", "Ergebnisse", "Rezultate"),
      0,
    ],
    [
      "activity",
      CalendarDays,
      t("Działania", "Activity", "Actividad", "Aktivitäten", "Activitate"),
      0,
    ],
    [
      "content",
      FileText,
      t("Treści", "Content", "Contenido", "Inhalte", "Conținut"),
      data?.articles.filter((a) => a.status === 3).length ?? 0,
    ],
    [
      "changes",
      ShieldCheck,
      t("Zgody", "Approvals", "Aprobaciones", "Freigaben", "Aprobări"),
      data?.changes.filter((c) => !c.decision).length ?? 0,
    ],
    [
      "knowledge",
      BookOpen,
      t(
        "Baza wiedzy",
        "Knowledge base",
        "Base de conocimiento",
        "Wissensdatenbank",
        "Bază de cunoștințe",
      ),
      0,
    ],
    ["chat", MessagesSquare, t("Czat", "Chat", "Chat", "Chat", "Chat"), 0],
  ] as const;
  const sidebar =
    external &&
    portalMenu &&
    createPortal(
      tabs.map(([key, Icon, title, count]) => (
        <button
          key={key}
          title={title}
          aria-label={title}
          className={current === key ? "active" : ""}
          aria-current={current === key ? "page" : undefined}
          onClick={() => {
            fail("");
            change(key);
          }}
        >
          <Icon />
          <span>{title}</span>
          {!!count && <em>{count}</em>}
        </button>
      )),
      portalMenu,
    );
  if (!data)
    return (
      <>
        {sidebar}
        {error ? <p role="alert">{error}</p> : <div className="loading" />}
      </>
    );
  const articles = data.articles;
  const months = Array.from(
    new Set([iso().slice(0, 7), ...data.summaries.map((r) => r.month)]),
  )
    .sort()
    .reverse();
  const selected = months.includes(month)
    ? month
    : data.summaries[0]?.month || months[0];
  const summary = data.summaries.find((r) => r.month === selected);
  const activity = (
    <section className="card activity">
      <div className="split">
        <h2>{actions(t)}</h2>
        {!external && (
          <button
            className="btn primary"
            onClick={() => open({ type: "summary" })}
          >
            <Plus size={16} />
            {add(t)}
          </button>
        )}
      </div>
      <div className="row">
        <select
          aria-label={actions(t)}
          value={selected}
          onChange={(e) => choose(e.target.value)}
        >
          {months.map((m) => (
            <option key={m} value={m}>
              {monthLabel(m, lang)}
            </option>
          ))}
        </select>
        {!external && summary && (
          <>
            <button
              className="circle"
              aria-label={t(
                "Edytuj",
                "Edit",
                "Editar",
                "Bearbeiten",
                "Editează",
              )}
              onClick={() => open({ type: "summary", row: summary })}
            >
              <Pencil size={15} />
            </button>
            <button
              className="circle"
              aria-label={remove(t)}
              onClick={() => {
                if (confirm(remove(t) + "?"))
                  save(
                    "summaries/" + summary.id + "?revision=" + summary.revision,
                    undefined,
                    "DELETE",
                  );
              }}
            >
              <Trash2 size={15} />
            </button>
          </>
        )}
      </div>
      {summary ? (
        <Article text={summary.body} />
      ) : (
        <p className="quiet">{empty(t)}</p>
      )}
    </section>
  );
  const contacts = <Contacts data={data} t={t} />;
  const chat = (
    <Chat
      cid={client.id}
      initialChannel={!external && start === "team" ? "team" : "client"}
      {...{ external, t, lang }}
    />
  );
  const isArticle = current === "content";
  const list = isArticle ? articles : data.changes;
  return (
    <div className="portal">
      {sidebar}
      {!external && (
        <div className="client-tabs portal-tabs">
          {tabs
            .filter(([key]) => key)
            .map(([key, Icon, title, count]) => (
              <button
                key={key}
                aria-pressed={current === key}
                onClick={() => {
                  fail("");
                  select(key);
                }}
              >
                <Icon size={16} />
                {title}
                {!!count && <em>{count}</em>}
              </button>
            ))}
        </div>
      )}
      {!modal && error && <p role="alert">{error}</p>}
      {!current ? (
        <div className="dashboard portal-overview">
          <div className="client-reports">{children}</div>
          {contacts}
          {chat}
          {activity}
          <Reports {...{ client, t, lang }} readOnly />
        </div>
      ) : current === "knowledge" ? (
        <ClientKnowledge {...{ client, t, external }} />
      ) : current === "chat" ? (
        <div className="dashboard portal-chat">
          {chat}
          {contacts}
        </div>
      ) : current === "activity" ? (
        <div className="dashboard portal-activity">
          {activity}
          {contacts}
        </div>
      ) : (
        <section className="card reviews">
          <div className="split">
            <h2>
              {isArticle
                ? t("Treści", "Content", "Contenido", "Inhalte", "Conținut")
                : t(
                    "Zmiany optymalizacyjne",
                    "Optimization changes",
                    "Cambios de optimización",
                    "Optimierungen",
                    "Modificări de optimizare",
                  )}
            </h2>
            {!external && !isArticle && (
              <button
                className="btn primary"
                onClick={() => open({ type: "propose" })}
              >
                <Plus size={16} />
                {propose(t)}
              </button>
            )}
          </div>
          {!external && isArticle && (
            <p className="quiet">
              {t(
                "W planie treści wybierz „Do akceptacji” lub „Opublikowane”, aby udostępnić tekst klientowi.",
                "Share articles in the content plan by selecting In review or Published.",
                "Comparte textos en el plan con En revisión o Publicado.",
                "Im Inhaltsplan mit In Prüfung oder Veröffentlicht teilen.",
                "În plan alege În revizuire sau Publicat pentru a distribui textul.",
              )}
            </p>
          )}
          {!list.length && (
            <p className="quiet">
              {isArticle
                ? t(
                    "Brak udostępnionych treści.",
                    "No shared content.",
                    "Sin contenido compartido.",
                    "Keine geteilten Inhalte.",
                    "Niciun conținut distribuit.",
                  )
                : t(
                    "Brak propozycji zmian.",
                    "No proposed changes.",
                    "Sin cambios propuestos.",
                    "Keine Vorschläge.",
                    "Nicio propunere.",
                  )}
            </p>
          )}
          {[...list]
            .sort(
              (a, b) =>
                Number(!!a.decision || ("status" in a && a.status === 4)) -
                Number(!!b.decision || ("status" in b && b.status === 4)),
            )
            .map((row) => {
              const live = "status" in row && row.status === 4;
              const d = row.decision;
              return (
                <button
                  key={row.id}
                  className="review-row"
                  disabled={busy}
                  onClick={() => {
                    if ("body" in row) open({ type: "changes", row });
                    else
                      run(async () => {
                        const article = await api<Content>(
                          "projects/" + client.id + "/content/" + row.id,
                        );
                        open({ type: "articles", row: article });
                      });
                  }}
                >
                  <strong className="grow">{row.title}</strong>
                  <span
                    className={
                      "review-state " +
                      (live
                        ? "live"
                        : d
                          ? d.approved
                            ? "approved"
                            : "returned"
                          : "waiting")
                    }
                  >
                    {live
                      ? published(t)
                      : d
                        ? d.approved
                          ? approved(t)
                          : isArticle
                            ? returned(t)
                            : declined(t)
                        : pending(t)}
                  </span>
                  <ChevronRight size={16} />
                </button>
              );
            })}
        </section>
      )}
      {modal && (
        <Dialog
          close={() => {
            if (!busy) close();
          }}
        >
          {modal.type === "summary" || modal.type === "propose" ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const fields = Object.fromEntries(
                  new FormData(e.currentTarget),
                );
                if (modal.type === "summary") {
                  const row = modal.row;

                  save(
                    row ? "summaries/" + row.id : "summaries",
                    { ...fields, revision: row?.revision },
                    row ? "PUT" : "POST",
                  );
                } else save("changes", fields);
              }}
            >
              <h2>{modal.type === "summary" ? actions(t) : propose(t)}</h2>
              {modal.type === "summary" ? (
                <label>
                  {t("Miesiąc", "Month", "Mes", "Monat", "Lună")}
                  <input
                    type="month"
                    required
                    name="month"
                    defaultValue={modal.row?.month || iso().slice(0, 7)}
                  />
                </label>
              ) : (
                <label>
                  {t("Tytuł", "Title", "Título", "Titel", "Titlu")}
                  <input required maxLength={240} name="title" />
                </label>
              )}
              <label>
                {t(
                  "Opis dla klienta",
                  "Description for the client",
                  "Descripción para el cliente",
                  "Beschreibung für Kunden",
                  "Descriere pentru client",
                )}
                <textarea
                  required
                  name="body"
                  rows={8}
                  defaultValue={modal.type === "summary" ? modal.row?.body : ""}
                  maxLength={modal.type === "summary" ? 50000 : 10000}
                />
              </label>
              <button className="btn primary" disabled={busy}>
                {modal.type === "summary"
                  ? t(
                      "Opublikuj opis",
                      "Publish summary",
                      "Publicar resumen",
                      "Bericht veröffentlichen",
                      "Publică rezumatul",
                    )
                  : t(
                      "Wyślij do akceptacji",
                      "Send for approval",
                      "Enviar para aprobación",
                      "Zur Freigabe senden",
                      "Trimite spre aprobare",
                    )}
              </button>
            </form>
          ) : (
            <Review {...{ external, t, lang, modal, busy, save }} />
          )}
          {error && <p role="alert">{error}</p>}
        </Dialog>
      )}
    </div>
  );
}

function Review({
  modal,
  external,
  busy,
  save,
  t,
  lang,
}: {
  modal: Extract<Modal, { type: "articles" | "changes" }>;
  external: boolean;
  busy: boolean;
  save: (url: string, body?: unknown, method?: string) => void;
  t: T;
  lang: Lang;
}) {
  const [note, type] = useState("");
  const row = modal.row,
    decision = row.decision;
  const article = modal.type === "articles" ? modal.row : null;
  const url = modal.type + "/" + row.id;
  const canDecide = external && !decision && (!article || article.status === 3);
  const agree = article
    ? t(
        "Akceptuję treść",
        "Approve content",
        "Aprobar contenido",
        "Inhalt freigeben",
        "Aprob conținutul",
      )
    : t("Wyrażam zgodę", "I agree", "Acepto", "Ich stimme zu", "Sunt de acord");
  const reject = article
    ? t(
        "Poproś o poprawki",
        "Request changes",
        "Solicitar cambios",
        "Änderungen anfordern",
        "Solicită modificări",
      )
    : t(
        "Nie wyrażam zgody",
        "I decline",
        "No acepto",
        "Ich lehne ab",
        "Nu sunt de acord",
      );
  function decide(approved: boolean) {
    if (confirm((approved ? agree : reject) + " · " + row.title + "?"))
      save(url + "/decision", { approved, note, revision: row.revision });
  }
  return (
    <div className="review-detail">
      <h2>{row.title}</h2>
      {article?.target && (
        <a
          className="link"
          href={article.target}
          target="_blank"
          rel="noopener noreferrer"
        >
          {article.target}
          <ArrowUpRight size={16} />
        </a>
      )}
      {article?.document && (
        <a
          className="link"
          href={article.document}
          target="_blank"
          rel="noopener noreferrer"
        >
          {t(
            "Otwórz dokument",
            "Open document",
            "Abrir documento",
            "Dokument öffnen",
            "Deschide documentul",
          )}
          <ArrowUpRight size={16} />
        </a>
      )}
      <Article text={row.body} />
      {decision && (
        <div className="approval-note">
          <strong>
            {decision.approved
              ? approved(t)
              : article
                ? returned(t)
                : declined(t)}
          </strong>{" "}
          · {decision.author} ·{" "}
          {new Date(decision.created * 1000).toLocaleString(lang)}
          <p>{decision.note}</p>
        </div>
      )}
      {canDecide && (
        <>
          <label>
            {t(
              "Uwagi (opcjonalnie)",
              "Comments (optional)",
              "Notas (opcional)",
              "Anmerkungen (optional)",
              "Observații (opțional)",
            )}
            <textarea
              value={note}
              maxLength={2000}
              onChange={(e) => type(e.target.value)}
            />
          </label>
          <div className="row">
            <button
              className="btn primary"
              disabled={busy}
              onClick={() => decide(true)}
            >
              <Check size={16} />
              {agree}
            </button>
            <button
              className="btn"
              disabled={busy}
              onClick={() => decide(false)}
            >
              <X size={16} />
              {reject}
            </button>
          </div>
        </>
      )}
      {!external && !article && !decision && (
        <button
          className="btn"
          disabled={busy}
          onClick={() => {
            if (confirm(remove(t) + "?"))
              save(url + "?revision=" + row.revision, undefined, "DELETE");
          }}
        >
          {remove(t)}
        </button>
      )}
    </div>
  );
}
