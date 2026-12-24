import { useState } from "react";
import { ArrowDown, ArrowUp, ChevronRight, ChevronsUpDown } from "lucide-react";
import {
  billingLabels,
  billingTitle,
  iso,
  isDone,
  monthLabel,
  type Client,
  type Lang,
  type T,
  type Task,
  type User,
} from "./model";
import { CompanyLogo } from "./Brand";
import { Logo } from "./views";
import "./clients.css";

// Ask the client's own site first. Google only fills in for sites without /favicon.ico.
const iconSources = (domain: string) => [
  `https://${domain}/favicon.ico`,
  `https://www.google.com/s2/favicons?sz=64&domain=${encodeURIComponent(domain)}`,
];

function SiteIcon({ client }: { client: Client }) {
  const [attempt, setAttempt] = useState(0);
  const [ready, setReady] = useState(false);
  const src = client.domain && iconSources(client.domain)[attempt];
  return (
    <span className={"site-icon" + (ready ? " ready" : "")} aria-hidden="true">
      {!ready && <Logo id={client.id} />}
      {src && (
        <img
          key={src}
          src={src}
          alt=""
          loading="lazy"
          draggable={false}
          referrerPolicy="no-referrer"
          onError={() => setAttempt((n) => n + 1)}
          onLoad={(e) => {
            // Google answers with a 16 px globe when it knows no icon.
            if (attempt === 1 && e.currentTarget.naturalWidth <= 16)
              setAttempt(2);
            else setReady(true);
          }}
        />
      )}
    </span>
  );
}

type SortKey =
  "client" | "company" | "specialist" | "manager" | "billing" | "tasks";

export function ClientList({
  t,
  lang,
  projects,
  tasks,
  users,
  navigate,
}: {
  t: T;
  lang: Lang;
  projects: Client[];
  tasks: Task[];
  users: User[];
  navigate: (path: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>();
  const month = iso().slice(0, 7);
  const names = new Map(users.map((u) => [u.email, u.name || u.email]));
  const person = (email?: string | null) =>
    email ? names.get(email) || email : "—";
  const billing = billingLabels(t);
  const labels: Record<SortKey, string> = {
    client: t("Klient", "Client", "Cliente", "Kunde", "Client"),
    company: t("Firma", "Company", "Empresa", "Firma", "Companie"),
    specialist: t(
      "Specjalista",
      "Specialist",
      "Especialista",
      "Spezialist",
      "Specialist",
    ),
    manager: t(
      "Opiekun klienta",
      "Account manager",
      "Gestor de cuentas",
      "Kundenbetreuer",
      "Responsabil client",
    ),
    billing: billingTitle(t),
    tasks:
      t("Zadania", "Tasks", "Tareas", "Aufgaben", "Sarcini") +
      " · " +
      monthLabel(month, lang),
  };
  const filtered = projects.filter((c) =>
    [c.name, c.domain, c.company, person(c.specialist), person(c.manager)]
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const rows = filtered.map((c) => {
    // Unfinished work from earlier months still counts until it is closed.
    const work = tasks.filter(
      (k) =>
        k.client === c.id &&
        (k.due.startsWith(month) || (k.due < month && !isDone(k.status))),
    );
    const done = work.filter((k) => isDone(k.status)).length;
    return { c, total: work.length, done };
  });
  // Payment statuses sort from solvent to debt collection, not by their label.
  const billingOrder = ["ok", "late", "paused", "collection"];
  const sortValue = ({ c, total, done }: (typeof rows)[number], key: SortKey) =>
    ({
      client: c.name,
      company: c.company,
      specialist: c.specialist ? person(c.specialist) : null,
      manager: c.manager ? person(c.manager) : null,
      billing: c.billing ? billingOrder.indexOf(c.billing) : null,
      tasks: total ? done / total : null,
    })[key];
  if (sort)
    rows.sort((a, b) => {
      const x = sortValue(a, sort.key);
      const y = sortValue(b, sort.key);
      // Missing values stay at the bottom in both directions.
      if (x === null || y === null) return +(x === null) - +(y === null);
      const order =
        typeof x === "number" && typeof y === "number"
          ? x - y
          : String(x).localeCompare(String(y), lang, { numeric: true });
      return sort.desc ? -order : order;
    });

  return (
    <section className="card clients client-list">
      <div className="split">
        <h2>
          {t("Klienci", "Clients", "Clientes", "Kunden", "Clienți")}{" "}
          <em>{projects.length}</em>
        </h2>
        <input
          className="lookup"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("Szukaj", "Search", "Buscar", "Suchen", "Caută")}
        />
      </div>
      <div className="client-rows">
        <div className="client-row client-head">
          {(Object.keys(labels) as SortKey[]).map((key) => {
            const active = sort?.key === key;
            const Icon = !active
              ? ChevronsUpDown
              : sort.desc
                ? ArrowDown
                : ArrowUp;
            const direction = !active
              ? t("sortuj", "sort", "ordenar", "sortieren", "sortează")
              : sort.desc
                ? t(
                    "malejąco",
                    "descending",
                    "descendente",
                    "absteigend",
                    "descrescător",
                  )
                : t(
                    "rosnąco",
                    "ascending",
                    "ascendente",
                    "aufsteigend",
                    "crescător",
                  );
            return (
              <button
                key={key}
                data-sort={key}
                className={active ? "active" : ""}
                aria-label={labels[key] + ", " + direction}
                onClick={() => setSort({ key, desc: active && !sort.desc })}
              >
                <span>{labels[key]}</span>
                <Icon size={12} />
              </button>
            );
          })}
        </div>
        {rows.map(({ c, total, done }) => {
          const status = c.billing || "";
          const ratio = total ? done / total : 0;
          const progress = total
            ? `${done}/${total}`
            : t(
                "Brak zadań",
                "No tasks",
                "Sin tareas",
                "Keine Aufgaben",
                "Nicio sarcină",
              );
          return (
            <div
              key={c.id}
              className="client-row"
              data-client={c.id}
              onClick={() => navigate("client/" + c.id)}
            >
              {/* Keyboard access; its click bubbles up to the row. */}
              <button className="client-open">
                <SiteIcon key={c.domain} client={c} />
                <span>
                  <strong>{c.name}</strong>
                  {c.domain !== c.name && <small>{c.domain}</small>}
                </span>
              </button>
              <div data-label={labels.company}>
                <span className="client-company">
                  <CompanyLogo compact company={c.company} />
                  <span>{c.company}</span>
                </span>
              </div>
              <div data-label={labels.specialist}>
                <span className="client-person">{person(c.specialist)}</span>
              </div>
              <div data-label={labels.manager}>
                <span className="client-person">{person(c.manager)}</span>
              </div>
              <div data-label={labels.billing}>
                <span
                  className="billing"
                  data-billing={status}
                  role="img"
                  aria-label={labels.billing + ": " + billing[status]}
                  title={billing[status]}
                />
              </div>
              <div data-label={labels.tasks}>
                <span
                  className="client-work"
                  role="img"
                  aria-label={labels.tasks + ": " + progress}
                  title={progress}
                >
                  {!!total && (
                    <i
                      style={{
                        // Keep a red sliver visible when nothing is done yet.
                        width: Math.max(ratio * 100, 6) + "%",
                        background: `hsl(${ratio * 145} 72% 42%)`,
                      }}
                    />
                  )}
                </span>
              </div>
              <ChevronRight className="client-arrow" size={16} />
            </div>
          );
        })}
        {!rows.length && (
          <p className="empty">
            {t(
              "Brak wyników",
              "No results",
              "Sin resultados",
              "Keine Ergebnisse",
              "Nu există rezultate",
            )}
          </p>
        )}
      </div>
    </section>
  );
}
