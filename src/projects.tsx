import { contentStages } from "./seoStages";
import {
  BriefFields,
  monthName,
  PagePlan,
  pageStages,
  type Brief,
  type Optimization,
} from "./planning";
import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowUpRight,
  ArrowLeft,
  ArrowRight,
  Pencil,
  Plus,
  ChevronRight,
  MessageSquare,
  ListChecks,
  FileText,
  Link2,
  Send,
  X,
  Search,
  ChartColumnIncreasing,
  FolderOpen,
  Tags,
  Globe,
  TrendingUp,
  Gauge,
  ChartNoAxesCombined,
} from "lucide-react";
import {
  type T,
  type Lang,
  type Client,
  type Comment,
  api,
  message,
  dayLabel,
} from "./model";
import { Dialog } from "./Dialog";
import { Submit, Article } from "./forms";

type Props = { t: T; lang: Lang; client: Client; readOnly: boolean };
type Shortcut = { key: string; name: string; default: string; url: string };
type Entry = { id: number; revision: number };
export type Content = Entry & {
  decision?: import("./model").Decision;
  brief?: Brief;
  title: string;
  keyword: string;
  body: string;
  status: number;
  deadline: string | null;
  document: string;
  target: string;
};
type Item = { current?: string; label: string; detail: string; done: boolean };
type Page = Entry & {
  optimization?: Optimization;
  url: string;
  items: Item[];
  comments: Comment[];
};
type RecordRow = Entry & {
  decision?: import("./model").Decision;
  period?: string;
  kind?: string;
  title: string;
  keyword: string;
  deadline: string | null;
  target: string;
  status: number;
  url: string;
  done: number;
  total: number;
  comments: number;
};
type Kind = "content" | "urls";
type List = { total: number; rows: RecordRow[] };
const icons: Record<string, typeof Globe> = {
  senuto: TrendingUp,
  ahrefs: Gauge,
  semrush: ChartNoAxesCombined,
  drive: FolderOpen,
  ga: ChartColumnIncreasing,
  gtm: Tags,
  gsc: Search,
  bing: Globe,
};
const palette: Record<string, string> = {
  senuto: "#20a67e",
  ahrefs: "#1f4d94",
  semrush: "#fb6841",
  drive: "#0b9a67",
  gsc: "#3869eb",
  ga: "#ef8d13",
  gtm: "#4285f4",
  bing: "#109caa",
};
const formData = (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<
    string,
    string
  >;
};
const internalOnly = (t: T) =>
  t(
    "Tylko dla zespołu",
    "Team only",
    "Solo equipo",
    "Nur für das Team",
    "Doar echipa",
  );
const addContent = (t: T) =>
  t(
    "Dodaj treść",
    "Add content",
    "Añadir contenido",
    "Inhalt hinzufügen",
    "Adaugă conținut",
  );
const comments = (t: T) =>
  t("Komentarze", "Comments", "Comentarios", "Kommentare", "Comentarii");
const deadline = (t: T) =>
  t(
    "Termin publikacji",
    "Publish date",
    "Fecha de publicación",
    "Veröffentlichung",
    "Data publicării",
  );
const keyword = (t: T) =>
  t("Fraza kluczowa", "Keyword", "Palabra clave", "Keyword", "Cuvânt cheie");
const target = (t: T) =>
  t("Docelowy URL", "Target URL", "URL de destino", "Ziel-URL", "URL țintă");
const addURL = (t: T) =>
  t(
    "Dodaj adresy URL",
    "Add URLs",
    "Añadir URL",
    "URLs hinzufügen",
    "Adaugă URL-uri",
  );
const subpages = (t: T) =>
  t("Podstrony", "Pages", "Páginas", "Unterseiten", "Pagini");
const plan = (t: T) =>
  t(
    "Plan treści",
    "Content plan",
    "Plan de contenidos",
    "Redaktionsplan",
    "Plan editorial",
  );

export function useRequest(t: T) {
  const [busy, wait] = useState(false),
    [error, fail] = useState("");
  async function run<R>(action: () => Promise<R>): Promise<R | undefined> {
    if (busy) return;
    wait(true);
    fail("");
    try {
      return await action();
    } catch (e) {
      if ((e as Error).message === "401") location.reload();
      else fail(message(t, e));
    } finally {
      wait(false);
    }
  }
  return { busy, error, run, fail };
}

export function Shortcuts({ t, client, readOnly }: Props) {
  const [links, set] = useState<Shortcut[]>([]),
    [editing, edit] = useState(false);
  const { busy, error, run, fail } = useRequest(t);
  const path = "projects/" + client.id + "/links";
  useEffect(() => {
    let current = true;
    api<Shortcut[]>(path)
      .then((rows) => {
        if (current) set(rows);
      })
      .catch((e) => fail(message(t, e)));
    return () => {
      current = false;
    };
  }, [path]);
  const title = t(
    "Szybkie linki",
    "Quick links",
    "Enlaces rápidos",
    "Schnellzugriff",
    "Linkuri rapide",
  );
  return (
    <section className="card shortcuts">
      <div className="split">
        <h2>{title}</h2>
        {!readOnly && !!links.length && (
          <button
            className="circle"
            aria-label={title}
            onClick={() => edit(true)}
          >
            <Pencil size={15} />
          </button>
        )}
      </div>
      {links.map((link) => {
        const Icon = icons[link.key];
        const color = palette[link.key];
        return (
          <a
            key={link.key}
            target="_blank"
            rel="noopener noreferrer"
            title={link.url || link.default}
            href={link.url || link.default}
          >
            <i style={{ color, background: color + "14" }}>
              <Icon size={16} />
            </i>
            {link.name}
            <ArrowUpRight size={16} />
          </a>
        );
      })}
      {!editing && error && <p className="error">{error}</p>}
      {editing && (
        <Dialog
          close={() => {
            edit(false);
            fail("");
          }}
        >
          <form
            onSubmit={(e) => {
              const values = formData(e);
              run(async () => {
                await api(path, values, "PUT");
                set(links.map((l) => ({ ...l, url: values[l.key].trim() })));
                edit(false);
              });
            }}
          >
            <h2>{title}</h2>
            <small>
              {internalOnly(t)} ·{" "}
              {t(
                "Wklej link HTTPS z danej usługi. Puste pole przywraca domyślny adres.",
                "Use an HTTPS link from each service. Leave blank for the default.",
                "Usa enlaces HTTPS del servicio. Deja vacío para restaurar.",
                "HTTPS-Link des Dienstes einfügen. Leer für Standard.",
                "Link HTTPS al serviciului. Lasă gol pentru valoarea implicită.",
              )}
            </small>
            {links.map((l) => (
              <label key={l.key}>
                {l.name}
                <input
                  type="url"
                  pattern="https://.+"
                  name={l.key}
                  placeholder={l.default}
                  defaultValue={l.url}
                />
              </label>
            ))}
            {error && <p className="error">{error}</p>}
            <Submit {...{ t, busy }} />
          </form>
        </Dialog>
      )}
    </section>
  );
}

export function ClientTabs({
  t,
  tab,
  taskCount,
  change,
}: {
  t: T;
  tab: string;
  taskCount: number;
  change: (tab: string) => void;
}) {
  return (
    <div className="client-tabs">
      {(
        [
          [
            ChartColumnIncreasing,
            "",
            t("Przegląd", "Overview", "Resumen", "Übersicht", "Prezentare"),
          ],
          [
            ListChecks,
            "tasks",
            t("Zadania", "Tasks", "Tareas", "Aufgaben", "Sarcini"),
          ],
          [FileText, "content", plan(t)],
          [Link2, "urls", subpages(t)],
          [
            TrendingUp,
            "backlinks",
            t(
              "Linki zewnętrzne",
              "Backlinks",
              "Enlaces externos",
              "Backlinks",
              "Linkuri externe",
            ),
          ],
          [
            ChartNoAxesCombined,
            "analytics",
            t("Analityka", "Analytics", "Analítica", "Analysen", "Analiză"),
          ],
          [ArrowUpRight, "google", "Google"],
          [
            MessageSquare,
            "portal",
            t(
              "Panel klienta",
              "Client portal",
              "Portal del cliente",
              "Kundenportal",
              "Portal client",
            ),
          ],
        ] as const
      ).map(([Icon, value, label]) => (
        <button
          key={String(value)}
          aria-pressed={tab === value}
          onClick={() => change(String(value))}
        >
          <Icon size={16} />
          {String(label)}
          {value === "tasks" && <em>{taskCount}</em>}
        </button>
      ))}
    </div>
  );
}

export function Records(props: Props & { kind: Kind }) {
  const { t, lang, client, kind, readOnly } = props;
  const articles = kind === "content";
  const path = "projects/" + client.id + "/";
  const [data, set] = useState<List>({ rows: [], total: 0 }),
    [page, turn] = useState(1),
    [q, search] = useState(""),
    [period, setPeriod] = useState(""),
    [status, filter] = useState(-1);
  const [version, refresh] = useState(0),
    [notice, notify] = useState(""),
    [loading, load] = useState(true);
  const [modal, open] = useState<Content | Page | "new">();
  const { busy, error, run, fail } = useRequest(t);
  const stages = articles
    ? contentStages(t)
    : pageStages(t).map((name, id) => ({ id, name, color: id }));
  const byId = new Map(stages.map((stage) => [stage.id, stage]));
  function close() {
    open(undefined);
    fail("");
  }
  function reload() {
    refresh((v) => v + 1);
  }
  useEffect(() => {
    let active = true;
    load(true);
    const timer = setTimeout(
      () =>
        api<List>(
          path +
            "list/" +
            kind +
            "?q=" +
            encodeURIComponent(q.trim()) +
            "&period=" +
            encodeURIComponent(period) +
            "&status=" +
            status +
            "&page=" +
            page,
        )
          .then((d) => {
            if (active) {
              set(d);
              if (!d.rows.length && page > 1) turn(page - 1);
            }
          })
          .catch((e) => {
            if (active) fail(message(t, e));
          })
          .finally(() => {
            if (active) load(false);
          }),
      q ? 200 : 0,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [page, q, period, status, version, kind, path]);
  const id = typeof modal === "object" ? modal.id : null;
  const address = path + kind + (id ? "/" + id : "");
  function remove() {
    if (typeof modal !== "object") return;
    run(async () => {
      await api(address + "?revision=" + modal.revision, undefined, "DELETE");
      close();
      reload();
      notify("");
    });
  }
  function save(payload: unknown) {
    run(async () => {
      const result = await api<{ added: number; skipped: number } | number>(
        address,
        payload,
        id ? "PUT" : "POST",
      );
      if (typeof result === "object") {
        notify(
          t("Dodano", "Added", "Añadidas", "Hinzugefügt", "Adăugate") +
            " " +
            result.added +
            " · " +
            t(
              "Pominięte duplikaty",
              "Duplicates skipped",
              "Duplicados omitidos",
              "Duplikate übersprungen",
              "Duplicate omise",
            ) +
            " " +
            result.skipped,
        );
      } else
        notify(t("Zapisano", "Saved", "Guardado", "Gespeichert", "Salvat"));
      if (!id) {
        search("");
        setPeriod("");
        filter(-1);
        turn(1);
      }
      close();
      reload();
    });
  }
  const common = { ...props, save, busy, remove: id ? remove : undefined };
  const label = articles ? plan(t) : subpages(t);
  const all = t(
    "Wszystkie statusy",
    "All statuses",
    "Todos los estados",
    "Alle Status",
    "Toate stările",
  );
  return (
    <section className="card records">
      <div className="split">
        <h2>
          {label} <em>{data.total}</em>
        </h2>
        {!readOnly && (
          <button
            className="btn primary"
            onClick={() => {
              notify("");
              fail("");
              open("new");
            }}
          >
            <Plus size={16} />
            {articles ? addContent(t) : addURL(t)}
          </button>
        )}
      </div>
      <div className="row tools">
        <input
          type="search"
          maxLength={300}
          placeholder={t("Szukaj", "Search", "Buscar", "Suchen", "Caută") + "…"}
          value={q}
          onChange={(e) => {
            search(e.target.value);
            turn(1);
          }}
        />
        <input
          type="month"
          value={period}
          aria-label={monthName(t)}
          title={monthName(t)}
          onChange={(e) => {
            setPeriod(e.target.value);
            turn(1);
          }}
        />
        <select
          aria-label={all}
          value={status}
          onChange={(e) => {
            filter(+e.target.value);
            turn(1);
          }}
        >
          <option value="-1">{all}</option>
          {stages.map(({ id, name }) => (
            <option value={id} key={id}>
              {name}
            </option>
          ))}
        </select>
      </div>
      {notice && <p role="status">{notice}</p>}
      {!modal && error && <p className="error">{error}</p>}
      {!!data.rows.length && (
        <div className="record-list" aria-busy={loading}>
          {data.rows.map((r) => (
            <button
              key={r.id}
              className="record"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  notify("");
                  open(await api<Content | Page>(path + kind + "/" + r.id));
                })
              }
            >
              {articles ? (
                <>
                  <FileText size={18} />
                  <span>
                    <strong>{r.title}</strong>
                    <small>
                      {[r.kind, r.period, r.keyword || r.target]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                  </span>
                  <small>
                    {r.deadline &&
                      dayLabel(r.deadline, lang) + " " + r.deadline.slice(0, 4)}
                  </small>
                  <b className={"stage s" + byId.get(r.status)?.color}>
                    {r.decision?.approved && r.status === 2
                      ? t(
                          "Zaakceptowano",
                          "Approved",
                          "Aprobado",
                          "Freigegeben",
                          "Aprobat",
                        )
                      : byId.get(r.status)?.name}
                  </b>
                </>
              ) : (
                <>
                  <Link2 size={18} />
                  <span>
                    <strong>{r.url}</strong>
                    <small>
                      {[byId.get(r.status)?.name, r.period]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                  </span>
                  <span className="progress">
                    <b>
                      <i
                        style={{ width: (100 * r.done) / (r.total || 1) + "%" }}
                      />
                    </b>
                    {r.done}/{r.total}
                  </span>
                  <small className="row">
                    <MessageSquare size={15} />
                    {r.comments}
                  </small>
                </>
              )}
              <ChevronRight size={17} />
            </button>
          ))}
        </div>
      )}
      {!loading && !data.rows.length && (
        <div className="empty">
          {q || status >= 0
            ? t(
                "Brak wyników",
                "No results",
                "Sin resultados",
                "Keine Ergebnisse",
                "Nu există rezultate",
              )
            : articles
              ? t(
                  "Nie ma jeszcze zaplanowanych treści.",
                  "No content planned yet.",
                  "Aún no hay contenido.",
                  "Noch keine Inhalte.",
                  "Nu există conținut planificat.",
                )
              : t(
                  "Brak podstron. Lista obejmuje adresy dodane ręcznie.",
                  "No pages yet. URLs are added manually.",
                  "Aún no hay páginas añadidas.",
                  "Noch keine Seiten hinzugefügt.",
                  "Nu există pagini adăugate.",
                )}
        </div>
      )}
      {data.total > 25 && (
        <div className="row pagination">
          <button
            disabled={page === 1}
            onClick={() => turn(page - 1)}
            aria-label="←"
          >
            <ArrowLeft size={17} />
          </button>
          {page} / {Math.ceil(data.total / 25)}
          <button
            aria-label="→"
            onClick={() => turn(page + 1)}
            disabled={page * 25 >= data.total}
          >
            <ArrowRight size={17} />
          </button>
        </div>
      )}
      {modal && (
        <Dialog close={close}>
          {articles ? (
            <ContentForm
              {...common}
              value={modal === "new" ? undefined : (modal as Content)}
            />
          ) : modal === "new" ? (
            <form
              onSubmit={(e) => {
                const f = formData(e);
                save({
                  urls: f.urls
                    .split(/\r?\n/)
                    .map((x) => x.trim())
                    .filter(Boolean),
                });
              }}
            >
              <h2>{addURL(t)}</h2>
              <small>
                {client.domain} ·{" "}
                {t(
                  "Jeden adres lub ścieżka w wierszu, maksymalnie 500. Duplikaty pominiemy.",
                  "One URL or path per line, up to 500. Duplicates are skipped.",
                  "Una URL o ruta por línea. Máximo 500, sin duplicados.",
                  "Eine URL oder ein Pfad pro Zeile. Maximal 500, ohne Duplikate.",
                  "Un URL sau o cale pe rând. Maximum 500, fără duplicate.",
                )}
              </small>
              <textarea
                aria-label="URL"
                rows={8}
                required
                name="urls"
                placeholder={"https://" + client.domain + "/blog\n/kontakt"}
              />
              <Submit {...{ t, busy }} />
            </form>
          ) : (
            <PageForm
              {...common}
              page={modal as Page}
              post={(body) =>
                run(async () => {
                  const note = await api<Comment>(address + "/comments", {
                    body,
                  });
                  reload();
                  return note;
                })
              }
            />
          )}
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
        </Dialog>
      )}
    </section>
  );
}

type EditorProps = Props & {
  save: (data: unknown) => void;
  busy: boolean;
  remove?(): void;
};

export function ContentForm({
  t,
  value: v,
  readOnly,
  busy,
  remove,
  save,
}: EditorProps & { value?: Content }) {
  const [brief, setBrief] = useState<Brief>(v?.brief || {});
  const [values, setValues] = useState<Record<string, string>>({
    title: v?.title || "",
    keyword: v?.keyword || "",
    target: v?.target || "",
    document: v?.document || "",
    status: String(v?.status || 0),
  });
  const stages = contentStages(t);
  const document = t(
    "Link do dokumentu",
    "Document link",
    "Enlace al documento",
    "Dokumentlink",
    "Link document",
  );
  if (readOnly && v)
    return (
      <>
        <h2>{v.title}</h2>
        <p>
          {stages.find((stage) => stage.id === v.status)?.name} · {v.deadline}
        </p>
        {v.keyword && (
          <p>
            {keyword(t)} · {v.keyword}
          </p>
        )}
        {v.target && (
          <a href={v.target} target="_blank" rel="noopener noreferrer">
            {v.target}
          </a>
        )}
        {v.document && (
          <a
            className="link"
            href={v.document}
            target="_blank"
            rel="noopener noreferrer"
          >
            {document}
            <ArrowUpRight size={16} />
          </a>
        )}
        <Article text={v.body} />
      </>
    );
  return (
    <form
      className="sheet-edit"
      onChange={(e) => {
        const el = e.target;
        if (!(
          el instanceof HTMLInputElement || el instanceof HTMLSelectElement
        ))
          return;
        if (Object.hasOwn(values, el.name))
          setValues({ ...values, [el.name]: el.value });
      }}
      onSubmit={(e) => {
        const f = formData(e);
        save({
          ...f,
          brief,
          revision: v?.revision,
          status: +f.status,
          deadline: f.deadline || null,
        });
      }}
    >
      <h2>{v ? plan(t) : addContent(t)}</h2>
      {v?.decision && (
        <p className="approval-note">
          <strong>
            {v.decision.approved
              ? t(
                  "Zaakceptowano",
                  "Approved",
                  "Aprobado",
                  "Freigegeben",
                  "Aprobat",
                )
              : t(
                  "Do poprawy",
                  "Needs changes",
                  "Por corregir",
                  "Zu korrigieren",
                  "De corectat",
                )}
          </strong>{" "}
          · {v.decision.author} ·{" "}
          {new Date(v.decision.created * 1000).toLocaleString()}
          <br />
          {v.decision.note}
        </p>
      )}
      {["3", "4"].includes(values.status) && (
        <small>
          {t(
            "Klient zobaczy tekst, dokument i adres docelowy. Wewnętrzne uwagi zapisz w briefie SEO.",
            "The client will see the text, document and target URL. Keep internal notes in the SEO brief.",
            "El cliente verá el texto, el documento y la URL. Usa el brief SEO para notas internas.",
            "Text, Dokument und Ziel-URL sind für Kunden sichtbar. Interne Notizen gehören ins SEO-Briefing.",
            "Clientul vede textul, documentul și URL-ul. Păstrează notele interne în brieful SEO.",
          )}
        </small>
      )}
      <label>
        {t("Tytuł", "Title", "Título", "Titel", "Titlu")}
        <input name="title" defaultValue={v?.title} maxLength={300} required />
      </label>
      <div className="pair">
        <label>
          Status
          <select name="status" defaultValue={v?.status ?? 0}>
            {stages.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          {deadline(t)}
          <input type="date" name="deadline" defaultValue={v?.deadline || ""} />
        </label>
      </div>
      <label>
        {keyword(t)}
        <input name="keyword" maxLength={300} defaultValue={v?.keyword} />
      </label>
      <label>
        {target(t)}
        <input name="target" defaultValue={v?.target} placeholder="/blog/…" />
      </label>
      <label>
        {document}
        <input
          name="document"
          type="url"
          defaultValue={v?.document}
          placeholder="https://docs.google.com/…"
        />
      </label>
      <label>
        {t(
          "Tekst dla klienta",
          "Client-facing text",
          "Texto para el cliente",
          "Text für den Kunden",
          "Text pentru client",
        )}
        <textarea
          name="body"
          maxLength={200000}
          defaultValue={v?.body}
          rows={6}
        />
      </label>
      <BriefFields {...{ t, brief, values }} set={setBrief} />
      <Submit {...{ t, busy, remove }} />
    </form>
  );
}

function PageForm({
  page,
  t,
  lang,
  readOnly,
  busy,
  save,
  remove,
  post,
}: EditorProps & {
  page: Page;
  post: (body: string) => Promise<Comment | undefined>;
}) {
  const [optimization, setPlan] = useState<Optimization>(
    page.optimization || {},
  );
  const [url, setUrl] = useState(page.url);
  const [items, set] = useState(page.items),
    [thread, notes] = useState(page.comments),
    [body, type] = useState("");
  function change(index: number, fields: Partial<Item>) {
    set(items.map((item, i) => (index === i ? { ...item, ...fields } : item)));
  }
  const title = t(
    "Optymalizacja podstrony",
    "Page optimization",
    "Optimización de página",
    "Seitenoptimierung",
    "Optimizarea paginii",
  );
  const add = t(
    "Dodaj optymalizację",
    "Add optimization",
    "Añadir optimización",
    "Optimierung hinzufügen",
    "Adaugă optimizare",
  );
  return (
    <>
      <h2>{title}</h2>
      <a
        className="page-link"
        target="_blank"
        rel="noopener noreferrer"
        href={page.url}
      >
        {page.url} <ArrowUpRight size={15} />
      </a>
      <form
        className="sheet-edit"
        onSubmit={(e) => {
          e.preventDefault();
          if (!readOnly)
            save({ url, optimization, items, revision: page.revision });
        }}
      >
        {!readOnly && (
          <label>
            URL
            <input
              name="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              required
            />
          </label>
        )}
        <PagePlan
          {...{ t, items, url, readOnly }}
          plan={optimization}
          set={setPlan}
        />
        <strong className="row">
          {t("Postęp", "Progress", "Progreso", "Fortschritt", "Progres")}
          <em>
            {items.filter((i) => i.done).length}/{items.length}
          </em>
        </strong>
        {items.map((item, i) => (
          <div key={i} className="check-item">
            <div className="row">
              <input
                aria-label={item.label || add}
                type="checkbox"
                disabled={readOnly}
                checked={item.done}
                onChange={() => change(i, { done: !item.done })}
              />
              {readOnly ? (
                <strong>{item.label}</strong>
              ) : (
                <>
                  <input
                    aria-label={add}
                    value={item.label}
                    maxLength={180}
                    required
                    placeholder={t(
                      "Nazwa zmiany",
                      "Change",
                      "Cambio",
                      "Änderung",
                      "Modificare",
                    )}
                    onChange={(e) => change(i, { label: e.target.value })}
                  />
                  <button
                    className="plain"
                    aria-label={"× " + item.label}
                    type="button"
                    onClick={() => set(items.filter((_, idx) => idx !== i))}
                  >
                    <X size={16} />
                  </button>
                </>
              )}
            </div>
            {readOnly ? (
              <>
                <p>{item.current}</p>
                <p>{item.detail}</p>
              </>
            ) : (
              <div className="pair">
                <label>
                  {t(
                    "Propozycja",
                    "Proposed",
                    "Propuesta",
                    "Vorschlag",
                    "Propunere",
                  )}{" "}
                  {/^meta (title|description)$/i.test(item.label) && (
                    <em>{item.detail.length}</em>
                  )}
                  <textarea
                    aria-label={item.label + " · SEO"}
                    value={item.detail}
                    rows={2}
                    maxLength={10000}
                    placeholder={t(
                      "Proponowana treść lub opis zmiany",
                      "Proposed text or change",
                      "Texto propuesto o cambio",
                      "Vorschlag oder Beschreibung",
                      "Text propus sau modificare",
                    )}
                    onChange={(e) => change(i, { detail: e.target.value })}
                  />
                </label>
                <label>
                  {t("Obecnie", "Current", "Actual", "Aktuell", "Actual")}{" "}
                  {/^meta (title|description)$/i.test(item.label) && (
                    <em>{item.current?.length || 0}</em>
                  )}
                  <textarea
                    value={item.current || ""}
                    maxLength={10000}
                    rows={2}
                    onChange={(e) => change(i, { current: e.target.value })}
                  />
                </label>
              </div>
            )}
          </div>
        ))}
        {!readOnly && (
          <>
            <div className="row presets">
              {[
                "Meta title",
                "Meta description",
                "Canonical",
                "Meta robots",
                "H1",
                "Nagłówki",
                "Linkowanie wewnętrzne",
              ]
                .filter((label) => !items.some((i) => i.label === label))
                .map((label) => (
                  <button
                    type="button"
                    key={label}
                    disabled={items.length >= 100}
                    onClick={() =>
                      set([...items, { label, detail: "", done: false }])
                    }
                  >
                    + {label}
                  </button>
                ))}
            </div>
            <button
              className="link"
              type="button"
              disabled={items.length >= 100}
              onClick={() =>
                set([...items, { label: "", detail: "", done: false }])
              }
            >
              <Plus size={16} />
              {add}
            </button>
            <small>{internalOnly(t)}</small>
            <Submit {...{ busy, t, remove }} />
          </>
        )}
      </form>
      <div className="thread url-thread">
        <h3>
          {comments(t)} <em>{thread.length}</em>
        </h3>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const n = await post(body);
            if (n) {
              notes([n, ...thread]);
              type("");
            }
          }}
        >
          <input
            required
            maxLength={5000}
            placeholder={comments(t) + "…"}
            value={body}
            onChange={(e) => type(e.target.value)}
          />
          <button
            aria-label="Send"
            className="btn primary"
            disabled={busy || !body.trim()}
          >
            <Send size={16} />
          </button>
        </form>
        {thread.map((n) => (
          <article key={n.id}>
            <strong>{n.author}</strong> ·{" "}
            {new Date(n.created * 1000).toLocaleString(lang)}
            <p>{n.body}</p>
          </article>
        ))}
      </div>
    </>
  );
}
