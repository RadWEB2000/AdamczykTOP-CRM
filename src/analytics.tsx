import { useEffect, useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { type T, type Client, type Lang, api, iso, message } from "./model";
import { Dialog } from "./Dialog";
import { Submit } from "./forms";
import { useRequest } from "./projects";

type Measurement = {
  id: number;
  revision: number;
  day: string;
  metrics: Record<string, number>;
};
const metrics = (t: T): Record<string, Record<string, string>> => {
  const keywords = t(
    "Organiczne słowa kluczowe",
    "Organic keywords",
    "Palabras orgánicas",
    "Organische Keywords",
    "Cuvinte organice",
  );
  const domains = t(
    "Domeny odsyłające",
    "Referring domains",
    "Dominios de referencia",
    "Verweisende Domains",
    "Domenii de referință",
  );
  const links = t(
    "Linki zwrotne",
    "Backlinks",
    "Enlaces entrantes",
    "Backlinks",
    "Backlinkuri",
  );
  const mentions = t(
    "Wzmianki",
    "Mentions",
    "Menciones",
    "Erwähnungen",
    "Mențiuni",
  );
  return {
    "Google Search Console": {
      clicks: t("Kliknięcia", "Clicks", "Clics", "Klicks", "Clicuri"),
      impressions: t(
        "Wyświetlenia",
        "Impressions",
        "Impresiones",
        "Impressionen",
        "Afișări",
      ),
      ctr: "CTR (%)",
      position: t(
        "Średnia pozycja",
        "Average position",
        "Posición media",
        "Mittlere Position",
        "Poziție medie",
      ),
      excluded: t(
        "Nie zaindeksowano",
        "Not indexed",
        "No indexadas",
        "Nicht indexiert",
        "Neindexate",
      ),
      indexed: t(
        "Zaindeksowano",
        "Indexed",
        "Indexadas",
        "Indexiert",
        "Indexate",
      ),
    },
    Semrush: {
      authority: "Authority Score",
      traffic: t(
        "Ruch organiczny",
        "Organic traffic",
        "Tráfico orgánico",
        "Organischer Traffic",
        "Trafic organic",
      ),
      share:
        t(
          "Udział w ruchu",
          "Traffic share",
          "Cuota de tráfico",
          "Traffic-Anteil",
          "Pondere trafic",
        ) + " (%)",
      semKeywords: keywords,
      semDomains: domains,
      semLinks: links,
      mentionsAI: mentions + " AI",
      citationsAI: t(
        "Cytowania AI",
        "AI citations",
        "Citas IA",
        "KI-Zitate",
        "Citări IA",
      ),
    },
    "Google Analytics": {
      users: t(
        "Liczba użytkowników",
        "Users",
        "Usuarios",
        "Nutzer",
        "Utilizatori",
      ),
      newUsers: t(
        "Nowi użytkownicy",
        "New users",
        "Usuarios nuevos",
        "Neue Nutzer",
        "Utilizatori noi",
      ),
      returning: t(
        "Powracający użytkownicy",
        "Returning users",
        "Usuarios recurrentes",
        "Wiederkehrende Nutzer",
        "Utilizatori recurenți",
      ),
      engagement:
        t(
          "Średni czas zaangażowania",
          "Average engagement time",
          "Tiempo de interacción",
          "Mittlere Interaktionsdauer",
          "Durată medie",
        ) + " (s)",
      engagedSessions: t(
        "Sesje z zaangażowaniem",
        "Engaged sessions",
        "Sesiones con interacción",
        "Interaktive Sitzungen",
        "Sesiuni cu interacțiune",
      ),
      events: t(
        "Liczba zdarzeń",
        "Events",
        "Eventos",
        "Ereignisse",
        "Evenimente",
      ),
      perSession: t(
        "Zdarzenia na sesję",
        "Events per session",
        "Eventos por sesión",
        "Ereignisse pro Sitzung",
        "Evenimente pe sesiune",
      ),
    },
    Senuto: { sen3: "TOP 3", sen10: "TOP 10", sen50: "TOP 50" },
    Ahrefs: {
      ah3: "TOP 3",
      ah10: "TOP 10",
      ah20: "TOP 20",
      ah50: "TOP 50",
      ahBeyond: "TOP 50+",
      dr: "DR",
      ahKeywords: keywords,
      ahLinks: links,
      ahDomains: domains,
      ai: "AI",
      overviews: "AI Overviews",
      chatgpt: "ChatGPT",
      gemini: "Gemini",
    },
    Brand24: {
      mentions,
      reach: t("Zasięg", "Reach", "Alcance", "Reichweite", "Acoperire"),
    },
  };
};

export function Analytics({
  client,
  t,
  lang,
}: {
  client: Client;
  t: T;
  lang: Lang;
}) {
  const path = "projects/" + client.id + "/analytics";
  const [rows, set] = useState<Measurement[]>([]),
    [version, reload] = useState(0);
  const [editing, open] = useState<Measurement>();
  const { busy, run, error, fail } = useRequest(t);
  const groups = metrics(t);
  const [source, select] = useState(Object.keys(groups)[0]);
  const entries = Object.entries(groups[source]);
  const add = t(
    "Dodaj pomiar",
    "Add measurement",
    "Añadir medición",
    "Messung hinzufügen",
    "Adaugă măsurare",
  );
  const date = t("Data", "Date", "Fecha", "Datum", "Data");
  const number = new Intl.NumberFormat(lang, { maximumFractionDigits: 4 });
  useEffect(() => {
    let active = true;
    api<Measurement[]>(path)
      .then((r) => {
        if (active) set(r);
      })
      .catch((e) => {
        if (active) fail(message(t, e));
      });
    return () => {
      active = false;
    };
  }, [version, path]);
  function close() {
    open(undefined);
    fail("");
  }
  function persist(data?: unknown) {
    if (!editing) return;
    run(async () => {
      if (data)
        await api(
          editing.id ? path + "/" + editing.id : path,
          data,
          editing.id ? "PUT" : "POST",
        );
      else
        await api(
          path + "/" + editing.id + "?revision=" + editing.revision,
          undefined,
          "DELETE",
        );
      close();
      reload((v) => v + 1);
    });
  }
  return (
    <section className="card records measurements">
      <div className="split">
        <h2>
          {t(
            "Pomiary",
            "Measurements",
            "Mediciones",
            "Messungen",
            "Măsurători",
          )}{" "}
          <em>{rows.length}</em>
        </h2>
        <button
          className="btn primary"
          onClick={() => open({ id: 0, day: iso(), revision: 1, metrics: {} })}
        >
          <Plus size={16} />
          {add}
        </button>
      </div>
      <div className="seo-stages">
        {Object.keys(groups).map((g) => (
          <button key={g} aria-pressed={g === source} onClick={() => select(g)}>
            {g}
          </button>
        ))}
      </div>
      {!editing && error && <p className="error">{error}</p>}
      <div className="metric-table" data-lenis-prevent>
        <table>
          <thead>
            <tr>
              <th>{date}</th>
              {entries.map(([key, label]) => (
                <th key={key}>{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>
                  <button className="link" onClick={() => open(row)}>
                    <Pencil size={14} />
                    {row.day}
                  </button>
                </td>
                {entries.map(([key]) => (
                  <td key={key}>
                    {row.metrics[key] === undefined
                      ? "—"
                      : number.format(row.metrics[key])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!rows.length && (
        <p>
          {t(
            "Dodaj pierwszy pomiar, aby porównać wyniki w czasie.",
            "Add your first measurement to compare results over time.",
            "Añade la primera medición.",
            "Erste Messung hinzufügen.",
            "Adaugă prima măsurare.",
          )}
        </p>
      )}
      {editing && (
        <Dialog close={close}>
          <form
            className="sheet-edit"
            onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              const day = form.get("day");
              form.delete("day");
              const values = Object.fromEntries(
                Array.from(form)
                  .filter(([, v]) => v !== "")
                  .map(([k, v]) => [k, Number(v)]),
              );
              if (!Object.keys(values).length)
                return fail(
                  t(
                    "Wpisz przynajmniej jeden wynik.",
                    "Enter at least one value.",
                    "Introduce un valor.",
                    "Mindestens einen Wert eingeben.",
                    "Introdu cel puțin o valoare.",
                  ),
                );
              persist({ day, metrics: values, revision: editing.revision });
            }}
          >
            <h2>{editing.id ? client.name : add}</h2>
            <label>
              {date}
              <input
                name="day"
                type="date"
                required
                defaultValue={editing.day}
              />
            </label>
            {client.ga && (
              <button
                className="btn"
                type="button"
                disabled={busy}
                onClick={(e) => {
                  const form = e.currentTarget.form!;
                  const day =
                    form.querySelector<HTMLInputElement>("[name=day]")!;
                  if (!day.reportValidity()) return;
                  run(async () => {
                    const requested = day.value;
                    const result = await api<Record<string, number>>(
                      "google/" + client.id + "/measurement?day=" + requested,
                    );
                    if (day.value !== requested) return;
                    for (const [key, value] of Object.entries(result)) {
                      const field = form.elements.namedItem(
                        key,
                      ) as HTMLInputElement;
                      if (field && !field.value) field.value = String(value);
                    }
                    select("Google Analytics");
                  });
                }}
              >
                Uzupełnij puste pola z GA4
              </button>
            )}
            {Object.entries(groups).map(([name, group]) => (
              <details open={source === name} key={name}>
                <summary>{name}</summary>
                <div className="pair">
                  {Object.entries(group).map(([key, label]) => (
                    <label key={key}>
                      {label}
                      <input
                        type="number"
                        step="any"
                        min="0"
                        name={key}
                        defaultValue={editing.metrics[key]}
                      />
                    </label>
                  ))}
                </div>
              </details>
            ))}
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            <Submit
              {...{ t, busy }}
              remove={editing.id ? () => persist() : undefined}
            />
          </form>
        </Dialog>
      )}
    </section>
  );
}
