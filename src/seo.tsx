import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  Copy,
  Check,
  FilePenLine,
  Link2,
  Plus,
  Search,
  ListFilter,
  ExternalLink,
} from "lucide-react";
import {
  api,
  message,
  dayLabel,
  type T,
  type Client,
  type Lang,
} from "./model";
import {
  ContentForm,
  Shortcuts,
  statusNames,
  useRequest,
  type Content,
} from "./projects";
import { Dialog } from "./Dialog";
import { Submit } from "./forms";

type Props = {
  t: T;
  lang: Lang;
  projects: Client[];
  company: string;
  navigate: (s: string) => void;
};
type Backlink = {
  id: number;
  revision: number;
  source: string;
  target: string;
  anchor: string;
  notes: string;
  rel: string;
  deadline: string | null;
  status: number;
};
type Row = {
  id: number;
  client: number;
  status: number;
  deadline: string | null;
  target: string;
  title?: string;
  keyword?: string;
  source?: string;
  anchor?: string;
  rel?: string;
};
type Listing = { rows: Row[]; counts: Record<number, number> };
type Editor = { client: Client; record?: Content | Backlink };
const linkStages = (t: T) => [
  t("Planowane", "Planned", "Planificados", "Geplant", "Planificate"),
  t("W realizacji", "In progress", "En curso", "In Arbeit", "În lucru"),
  t("Opublikowane", "Published", "Publicados", "Veröffentlicht", "Publicate"),
  t("Utracone", "Lost", "Perdidos", "Verloren", "Pierdute"),
];
const clientLabel = (t: T) =>
  t("Klient", "Client", "Cliente", "Kunde", "Client");
const linksLabel = (t: T) =>
  t(
    "Linkowanie zewnętrzne",
    "Link building",
    "Enlaces externos",
    "Linkaufbau",
    "Linkuri externe",
  );
const targetLabel = (t: T) =>
  t("Docelowy URL", "Target URL", "URL de destino", "Ziel-URL", "URL țintă");
const dateLabel = (t: T) =>
  t(
    "Data publikacji",
    "Publication date",
    "Fecha de publicación",
    "Veröffentlichung",
    "Data publicării",
  );

function BacklinkForm({
  t,
  value,
  domain,
  busy,
  remove,
  save,
}: {
  t: T;
  value?: Backlink;
  domain: string;
  busy: boolean;
  remove?: () => void;
  save: (data: unknown) => void;
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(e.currentTarget));
        save({
          ...f,
          status: Number(f.status),
          deadline: f.deadline || null,
          revision: value?.revision,
        });
      }}
    >
      <h2>{linksLabel(t)}</h2>
      <label>
        {t(
          "URL publikacji zewnętrznej",
          "External publication URL",
          "URL de publicación",
          "Externe URL",
          "URL publicație externă",
        )}
        <input
          required
          name="source"
          type="url"
          pattern="https?://.+"
          placeholder="https://example.com/…"
          defaultValue={value?.source}
        />
      </label>
      <label>
        {targetLabel(t)} · {domain}
        <input
          required
          name="target"
          defaultValue={value?.target}
          placeholder={"https://" + domain + "/"}
        />
      </label>
      <div className="pair">
        <label>
          Anchor
          <input name="anchor" maxLength={500} defaultValue={value?.anchor} />
        </label>
        <label>
          Rel
          <select name="rel" defaultValue={value?.rel}>
            {["follow", "nofollow", "sponsored", "ugc"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="pair">
        <label>
          Status
          <select name="status" defaultValue={value?.status}>
            {linkStages(t).map((s, i) => (
              <option key={i} value={i}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label>
          {dateLabel(t)}
          <input
            name="deadline"
            type="date"
            defaultValue={value?.deadline || ""}
          />
        </label>
      </div>
      <label>
        {t(
          "Notatki zespołu",
          "Team notes",
          "Notas del equipo",
          "Teamnotizen",
          "Notițe interne",
        )}
        <textarea
          name="notes"
          maxLength={10000}
          rows={3}
          defaultValue={value?.notes}
        />
      </label>
      <Submit {...{ t, busy, remove }} />
    </form>
  );
}

function Clients({
  t,
  projects,
  selected,
  change,
  all = false,
}: {
  t: T;
  projects: Client[];
  selected: number;
  change: (id: number) => void;
  all?: boolean;
}) {
  return (
    <select
      className="seo-client"
      aria-label={clientLabel(t)}
      value={selected}
      onChange={(e) => change(+e.target.value)}
    >
      {all && (
        <option value={0}>
          {t(
            "Wszyscy klienci",
            "All clients",
            "Todos los clientes",
            "Alle Kunden",
            "Toți clienții",
          )}
        </option>
      )}
      {projects.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name} · {c.domain}
        </option>
      ))}
    </select>
  );
}

export function SeoList({
  kind,
  t,
  lang,
  projects,
  company,
  navigate,
}: Props & { kind: "content" | "backlinks" }) {
  const links = kind === "backlinks",
    Icon = links ? Link2 : FilePenLine;
  const title = links
    ? linksLabel(t)
    : t("Content", "Content", "Contenido", "Content", "Conținut");
  const add = links
    ? t(
        "Dodaj link",
        "Add link",
        "Añadir enlace",
        "Link hinzufügen",
        "Adaugă link",
      )
    : t(
        "Dodaj treść",
        "Add content",
        "Añadir contenido",
        "Inhalt hinzufügen",
        "Adaugă conținut",
      );
  const stages = links ? linkStages(t) : statusNames(t);
  const [selected, select] = useState(0),
    [filter, setFilter] = useState(-1),
    [q, search] = useState(""),
    [page, turn] = useState(1);
  const [data, set] = useState<Listing>({ rows: [], counts: {} }),
    [editing, edit] = useState<Editor>(),
    [version, reload] = useState(0),
    [loading, load] = useState(true);
  const { run, busy, error, fail } = useRequest(t);
  const clients = new Map(projects.map((c) => [c.id, c]));
  const total = Object.values(data.counts).reduce((a, b) => a + b, 0);
  const count = filter === -1 ? total : data.counts[filter] || 0;
  useEffect(() => {
    let active = true;
    load(true);
    const params = new URLSearchParams({
      q,
      company,
      page: String(page),
      status: String(filter),
    });
    if (selected) params.set("cid", String(selected));
    const timer = setTimeout(
      () =>
        api<Listing>("seo/" + kind + "?" + params)
          .then((result) => {
            if (!active) return;
            set(result);
            if (page > 1 && !result.rows.length) turn(page - 1);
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
  }, [kind, company, selected, filter, q, page, version]);
  function close() {
    edit(undefined);
    fail("");
  }
  function address(cid: number, id?: number) {
    const base = links
      ? "seo/backlinks/" + cid
      : "projects/" + cid + "/content";
    return id ? base + "/" + id : base;
  }
  function persist(payload?: unknown) {
    if (!editing) return;
    const { client, record } = editing;
    run(async () => {
      const base = address(client.id, record?.id);
      if (payload) await api(base, payload, record ? "PUT" : "POST");
      else if (record)
        await api(base + "?revision=" + record.revision, undefined, "DELETE");
      if (!record) {
        setFilter(-1);
        turn(1);
        search("");
        if (selected) select(client.id);
      }
      close();
      reload((v) => v + 1);
    });
  }
  const controls = {
    t,
    busy,
    remove: editing?.record ? () => persist() : undefined,
    save: persist,
  };
  return (
    <>
      <header>
        <h1>{title}</h1>
        <button
          className="btn primary"
          disabled={!projects.length}
          onClick={() => {
            fail("");
            edit({ client: clients.get(selected) || projects[0] });
          }}
        >
          <Plus size={18} />
          {add}
        </button>
      </header>
      <section className="card records seo-list">
        <div className="seo-filters">
          <Clients
            {...{ t, projects, selected }}
            change={(id) => {
              select(id);
              turn(1);
            }}
            all
          />
          <label>
            <Search size={16} />
            <input
              aria-label={t("Szukaj", "Search", "Buscar", "Suchen", "Caută")}
              maxLength={300}
              type="search"
              value={q}
              placeholder={
                links
                  ? t(
                      "Szukaj adresu lub anchora",
                      "Search URLs or anchors",
                      "Buscar URL o ancla",
                      "URLs oder Anker suchen",
                      "Caută URL sau ancoră",
                    )
                  : t(
                      "Szukaj tytułu lub frazy",
                      "Search titles or keywords",
                      "Buscar título o palabra",
                      "Titel oder Keyword suchen",
                      "Caută titlu sau expresie",
                    )
              }
              onChange={(e) => {
                search(e.target.value);
                turn(1);
              }}
            />
          </label>
        </div>
        <div className="seo-stages">
          {[t("Wszystkie", "All", "Todos", "Alle", "Toate"), ...stages].map(
            (s, i) => (
              <button
                key={i}
                aria-pressed={filter === i - 1}
                onClick={() => {
                  setFilter(i - 1);
                  turn(1);
                }}
              >
                {!!i && (
                  <i
                    className={
                      "stage-dot s" + (links ? [0, 1, 4, 5][i - 1] : i - 1)
                    }
                  />
                )}
                {s}
                <em>{i === 0 ? total : data.counts[i - 1] || 0}</em>
              </button>
            ),
          )}
        </div>
        {!editing && error && <p className="error">{error}</p>}
        {data.rows.length > 0 ? (
          <div className="seo-table" aria-busy={loading}>
            <div className="seo-row seo-head">
              <span>
                {links
                  ? t(
                      "Źródło i cel",
                      "Source and target",
                      "Origen y destino",
                      "Quelle und Ziel",
                      "Sursă și destinație",
                    )
                  : t(
                      "Tytuł i fraza",
                      "Title and keyword",
                      "Título y palabra clave",
                      "Titel und Keyword",
                      "Titlu și cuvânt",
                    )}
              </span>
              <span>{clientLabel(t)}</span>
              <span>{dateLabel(t)}</span>
              <span>Status</span>
            </div>
            {data.rows.map((r) => {
              const c = clients.get(r.client);
              if (!c) return null;
              const openRecord = () =>
                run(async () => {
                  const record = await api<Content | Backlink>(
                    address(c.id, r.id),
                  );
                  edit({ client: c, record });
                });
              return (
                <div key={r.id} className="seo-row">
                  <button
                    disabled={busy}
                    className="seo-title"
                    onClick={openRecord}
                  >
                    <strong>{links ? r.source : r.title}</strong>
                    <small>
                      {links
                        ? [r.rel, r.anchor, r.target]
                            .filter(Boolean)
                            .join(" · ")
                        : r.keyword || r.target}
                    </small>
                  </button>
                  <button
                    className="seo-account"
                    onClick={() =>
                      navigate("client/" + c.id + (links ? "" : "/content"))
                    }
                  >
                    {c.name}
                    <small>{c.company}</small>
                  </button>
                  <small>
                    {r.deadline
                      ? dayLabel(r.deadline, lang) +
                        " " +
                        r.deadline.slice(0, 4)
                      : "—"}
                  </small>
                  <b
                    className={
                      "stage s" + (links ? [0, 1, 4, 5][r.status] : r.status)
                    }
                  >
                    {stages[r.status]}
                  </b>
                  {links ? (
                    <a
                      className="circle"
                      aria-label={r.source}
                      href={r.source}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <ExternalLink size={15} />
                    </a>
                  ) : (
                    <button
                      aria-label={r.title}
                      className="circle"
                      disabled={busy}
                      onClick={openRecord}
                    >
                      <ChevronRight size={17} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          !loading &&
          !error && (
            <div className="seo-empty">
              <i>
                <Icon size={28} />
              </i>
              <h2>
                {!projects.length
                  ? t(
                      "Brak klientów",
                      "No clients",
                      "Sin clientes",
                      "Keine Kunden",
                      "Fără clienți",
                    )
                  : q || filter !== -1
                    ? t(
                        "Brak wyników",
                        "No results",
                        "Sin resultados",
                        "Keine Ergebnisse",
                        "Nu există rezultate",
                      )
                    : links
                      ? t(
                          "Brak linków zewnętrznych",
                          "No backlinks",
                          "Sin enlaces",
                          "Keine Backlinks",
                          "Fără linkuri",
                        )
                      : t(
                          "Brak zaplanowanych treści",
                          "No content planned",
                          "Sin contenido",
                          "Keine Inhalte",
                          "Fără conținut",
                        )}
              </h2>
              {projects.length > 0 && !q && filter === -1 && (
                <p>
                  {links
                    ? t(
                        "Dodaj adres publikacji i podstronę klienta, do której prowadzi link.",
                        "Add the source and the client page it links to.",
                        "Añade la fuente y el destino del enlace.",
                        "Quelle und verlinkte Kundenseite hinzufügen.",
                        "Adaugă sursa și pagina de destinație.",
                      )
                    : t(
                        "Tutaj zobaczysz treści dodane również w planach klientów.",
                        "Content from client plans also appears here.",
                        "Aquí también aparecen los planes de clientes.",
                        "Hier erscheinen auch die Inhalte der Kundenpläne.",
                        "Aici apar și planurile clienților.",
                      )}
                </p>
              )}
            </div>
          )
        )}
        {count > 25 && (
          <div className="row pagination">
            <button
              disabled={page === 1}
              onClick={() => turn(page - 1)}
              aria-label="←"
            >
              <ArrowLeft size={17} />
            </button>
            {page} / {Math.ceil(count / 25)}
            <button
              aria-label="→"
              onClick={() => turn(page + 1)}
              disabled={page * 25 >= count}
            >
              <ArrowRight size={17} />
            </button>
          </div>
        )}
      </section>
      {editing && (
        <Dialog close={close}>
          {editing.record ? (
            <small>
              {editing.client.name} · {editing.client.domain}
            </small>
          ) : (
            <label>
              {clientLabel(t)}
              <Clients
                {...{ t, projects }}
                selected={editing.client.id}
                change={(id) => edit({ client: clients.get(id)! })}
              />
            </label>
          )}
          {links ? (
            <BacklinkForm
              {...controls}
              value={editing.record as Backlink | undefined}
              domain={editing.client.domain}
            />
          ) : (
            <ContentForm
              {...controls}
              value={editing.record as Content | undefined}
              client={editing.client}
              readOnly={false}
              lang={lang}
            />
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </Dialog>
      )}
    </>
  );
}

function CopyText({ text, t }: { text: string; t: T }) {
  const [state, set] = useState(0);
  useEffect(() => {
    set(0);
  }, [text]);
  return (
    <button
      className="btn"
      disabled={!text}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          set(1);
        } catch {
          set(2);
        }
      }}
    >
      {state === 1 ? <Check size={16} /> : <Copy size={16} />}
      {state === 1
        ? t("Skopiowano", "Copied", "Copiado", "Kopiert", "Copiat")
        : state === 2
          ? t(
              "Zaznacz i skopiuj ręcznie",
              "Copy manually",
              "Copia manualmente",
              "Manuell kopieren",
              "Copiază manual",
            )
          : t("Kopiuj", "Copy", "Copiar", "Kopieren", "Copiază")}
    </button>
  );
}
function Snippet({ client, t }: { client: Client; t: T }) {
  const [title, setTitle] = useState(""),
    [description, setDescription] = useState(""),
    [path, setPath] = useState("/");
  const url = "https://" + client.domain + "/" + path.replace(/^\/+/, "");
  return (
    <>
      <label>
        {targetLabel(t)}
        <input
          value={path}
          placeholder="/blog/"
          onChange={(e) => setPath(e.target.value)}
        />
      </label>
      <label>
        Meta title <em>{Array.from(title).length}</em>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={client.name}
        />
      </label>
      <label>
        Meta description <em>{Array.from(description).length}</em>
        <textarea
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </label>
      <div className="snippet">
        <small>{url}</small>
        <strong>{title || client.name}</strong>
        <p>
          {description ||
            t(
              "Tu pojawi się opis strony.",
              "Page description preview.",
              "Vista previa de la descripción.",
              "Vorschau der Beschreibung.",
              "Previzualizarea descrierii.",
            )}
        </p>
      </div>
      <CopyText
        t={t}
        text={title || description ? [url, title, description].join("\n") : ""}
      />
    </>
  );
}
function Keywords({ t, lang }: { t: T; lang: Lang }) {
  const [text, set] = useState(""),
    [sort, order] = useState(false);
  const phrases = text
    .split(/\r?\n/)
    .map((x) => x.trim().replace(/\s+/g, " "))
    .filter(Boolean);
  const unique = new Map<string, string>();
  for (const phrase of phrases) {
    const key = phrase.toLocaleLowerCase(lang);
    if (!unique.has(key)) unique.set(key, phrase);
  }
  const cleaned = [...unique.values()];
  if (sort) cleaned.sort((a, b) => a.localeCompare(b, lang));
  const result = cleaned.join("\n");
  return (
    <>
      <label>
        {t(
          "Jedna fraza w wierszu",
          "One keyword per line",
          "Una frase por línea",
          "Ein Begriff je Zeile",
          "O expresie pe rând",
        )}
        <textarea rows={7} value={text} onChange={(e) => set(e.target.value)} />
      </label>
      <label className="row">
        <input type="checkbox" checked={sort} onChange={() => order(!sort)} />{" "}
        A–Z
      </label>
      <label>
        {t(
          "Unikalne frazy",
          "Unique keywords",
          "Frases únicas",
          "Eindeutige Keywords",
          "Expresii unice",
        )}{" "}
        <em>
          {unique.size} / {phrases.length}
        </em>
        <textarea rows={7} value={result} readOnly />
      </label>
      <CopyText text={result} t={t} />
    </>
  );
}

export function SeoTools({ projects, t, lang, navigate }: Props) {
  const [selected, select] = useState(0);
  const client = projects.find((c) => c.id === selected) || projects[0];
  const [tool, change] = useState(0);
  const tabs = [
    t(
      "Podgląd SERP",
      "SERP preview",
      "Vista SERP",
      "SERP-Vorschau",
      "Previzualizare SERP",
    ),
    t("Lista fraz", "Keywords", "Palabras clave", "Keywords", "Cuvinte cheie"),
  ];
  return (
    <>
      <header>
        <h1>
          {t(
            "Narzędzia SEO",
            "SEO tools",
            "Herramientas SEO",
            "SEO-Tools",
            "Instrumente SEO",
          )}
        </h1>
        {client && (
          <Clients
            t={t}
            projects={projects}
            selected={client.id}
            change={select}
          />
        )}
      </header>
      <div className="dashboard seo-tools">
        <section className="card">
          <div className="client-tabs">
            <button aria-pressed={tool === 0} onClick={() => change(0)}>
              <Search size={16} />
              {tabs[0]}
            </button>
            <button aria-pressed={tool === 1} onClick={() => change(1)}>
              <ListFilter size={16} />
              {tabs[1]}
            </button>
          </div>
          <div className="seo-panel" hidden={tool !== 0}>
            {client ? (
              <>
                <Snippet key={client.id} t={t} client={client} />
                <button
                  className="link"
                  onClick={() => navigate("client/" + client.id + "/urls")}
                >
                  {t(
                    "Podstrony klienta",
                    "Client pages",
                    "Páginas del cliente",
                    "Kundenseiten",
                    "Pagini client",
                  )}{" "}
                  <ArrowUpRight size={16} />
                </button>
              </>
            ) : (
              <p>
                {t(
                  "Dodaj klienta",
                  "Add client",
                  "Añadir cliente",
                  "Kunde hinzufügen",
                  "Adaugă client",
                )}
              </p>
            )}
          </div>
          <div className="seo-panel" hidden={tool !== 1}>
            <Keywords t={t} lang={lang} />
          </div>
        </section>
        {client && (
          <Shortcuts
            key={client.id}
            client={client}
            t={t}
            lang={lang}
            readOnly={false}
          />
        )}
      </div>
    </>
  );
}
