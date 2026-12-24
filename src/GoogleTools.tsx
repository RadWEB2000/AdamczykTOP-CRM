import { useEffect, useState } from "react";
import { api, type Client, type Session, type Task } from "./model";
import { call } from "./google";
type Props = {
  client: Client;
  session: Session;
  openTask: (k: Partial<Task>) => void;
};
type Stats = {
  clicks: number;
  impressions: number;
  ctr: number | null;
  position: number | null;
  sessions: number;
  events: number;
  days: number;
  expected: number;
};
type Speed = {
  day: string;
  id: number;
  data: {
    url: string;
    device: string;
    scores: Record<string, number>;
    metrics: Record<string, string>;
    tips: string[];
  };
};
type History = {
  pages: string[];
  speed: Speed[];
  observations: {
    day: string;
    id: number;
    data: { url: string; note: string };
  }[];
  months: {
    month: string;
    data: { current: Stats; previous: Stats; notes: string[] };
  }[];
};
const tabs = [
  "PageSpeed",
  "Wizytówki",
  "Tag Manager",
  "Frazy",
  "Analiza miesięczna",
  "Dysk",
];
function useAction() {
  const [error, fail] = useState(""),
    [busy, wait] = useState(false);
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    wait(true);
    fail("");
    try {
      await fn();
    } catch (err) {
      const msg = (err as Error).message;
      fail(
        (
          {
            403: "Brak dostępu.",
            429: "Wyczerpano limit CRM lub Google. Spróbuj później.",
            422: "Sprawdź adres i domenę klienta.",
            502: "Google nie zwróciło wyniku. Sprawdź dostępność strony i konfigurację usługi.",
          } as Record<string, string>
        )[msg] || msg,
      );
    } finally {
      wait(false);
    }
  }
  return {
    run,
    busy,
    status: error ? (
      <p role="alert">{error}</p>
    ) : busy ? (
      <small>Trwa pobieranie…</small>
    ) : null,
  };
}
export function GoogleTools(p: Props) {
  const [tab, select] = useState(tabs[0]),
    [data, set] = useState<History>(),
    [url, page] = useState("https://" + p.client.domain + "/"),
    [device, mode] = useState("mobile");
  const path = "google/" + p.client.id;
  const { run, busy, status } = useAction();
  async function fetchData() {
    set(await api<History>(path));
  }
  useEffect(() => {
    run(fetchData);
  }, []);
  return (
    <section className="card hub-form google-panel measurements">
      <div className="split">
        <h2>Google · {p.client.name}</h2>
        <span className="indicator">Limity dzienne CRM</span>
      </div>
      <div className="seo-stages">
        {tabs.map((name) => (
          <button
            key={name}
            onClick={() => select(name)}
            aria-pressed={name === tab}
          >
            {name}
          </button>
        ))}
      </div>
      {status}
      {tab === tabs[0] && (
        <>
          <h2>PageSpeed Insights</h2>
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              run(async () => {
                await api(path + "/speed", { url, device });
                await fetchData();
              });
            }}
          >
            <label>
              Publiczna podstrona HTTPS
              <input
                type="url"
                required
                list="addresses"
                value={url}
                onChange={(e) => page(e.target.value)}
              />
            </label>
            <datalist id="addresses">
              {[
                ...new Set([
                  ...(data?.pages || []),
                  ...(data?.speed || []).map((x) => x.data.url),
                ]),
              ].map((u) => (
                <option key={u} value={u} />
              ))}
            </datalist>
            <label>
              Urządzenie
              <select value={device} onChange={(e) => mode(e.target.value)}>
                <option value="mobile">Telefon</option>
                <option value="desktop">Komputer</option>
              </select>
            </label>
            <button disabled={busy} className="btn primary">
              Uruchom test
            </button>
          </form>
          <small>
            Test wysyła adres do Google tylko na żądanie. Maksymalnie 6 prób na
            klienta i 30 w całym CRM dziennie. Bez parametrów w adresie.
          </small>
          {data?.speed.map(({ day, id, data: d }, i) => (
            <details key={id} open={!i}>
              <summary>
                {day} · {d.device === "mobile" ? "Telefon" : "Komputer"} ·{" "}
                {d.url} · {d.scores.performance ?? "—"}/100
              </summary>
              <p>
                {Object.entries(d.scores)
                  .map(([k, v]) => k + " " + v)
                  .join(" · ")}
              </p>
              <small>
                {Object.entries(d.metrics)
                  .map(([k, v]) => k + " " + (v || "—"))
                  .join(" · ")}
              </small>
              {d.tips.map((x) => (
                <p key={x}>{x}</p>
              ))}
              <button
                className="link"
                onClick={() =>
                  p.openTask({
                    client: p.client.id,
                    title: "Optymalizacja PageSpeed",
                    body: [d.url, ...d.tips].join("\n"),
                  })
                }
              >
                Utwórz zadanie
              </button>
            </details>
          ))}
          {!data?.speed.length && (
            <small>Tu pojawi się historia pomiarów.</small>
          )}
        </>
      )}
      {tab === tabs[1] && <Business {...p} />}
      {tab === tabs[2] && <Tags {...p} />}
      {tab === tabs[3] && <Keywords {...p} />}
      {tab === tabs[4] && data && (
        <Monthly
          {...p}
          data={data}
          save={(url, note) =>
            run(async () => {
              await api(path + "/observation", { url, note });
              await fetchData();
            })
          }
          busy={busy}
        />
      )}
      {tab === tabs[5] && <Drive {...p} />}
    </section>
  );
}

type Named = {
  name: string;
  displayName?: string;
  accountName?: string;
  path?: string;
};
type Location = {
  name: string;
  title: string;
  websiteUri?: string;
  phoneNumbers?: { primaryPhone?: string };
  storefrontAddress?: { addressLines?: string[]; locality?: string };
  metadata?: { mapsUri?: string };
  profile?: { description?: string };
};
function Business({ client, session }: Props) {
  const { run, busy, status } = useAction();
  const [accounts, set] = useState<Named[]>([]),
    [locations, show] = useState<Location[]>([]),
    [account, pick] = useState(""),
    [result, info] = useState("");
  const key = "gbp." + session.user!.email + "." + client.id;
  const [ids, assign] = useState<string[]>(() =>
    JSON.parse(localStorage.getItem(key) || "[]"),
  );
  const mask =
    "name,title,websiteUri,phoneNumbers,storefrontAddress,metadata,profile";
  async function load(a: string) {
    const rows: Location[] = [];
    let token = "";
    do {
      const res: { locations?: Location[]; nextPageToken?: string } =
        await call(
          session,
          "business",
          "v1/" +
            a +
            "/locations?" +
            new URLSearchParams({
              readMask: mask,
              pageSize: "100",
              pageToken: token,
            }),
          undefined,
          "GET",
          true,
        );
      rows.push(...(res.locations || []));
      token = res.nextPageToken || "";
    } while (token && rows.length < 500);
    show(rows);
    pick(a);
  }
  return (
    <>
      <div className="split">
        <h2>Profil Firmy w Google</h2>
        <a
          className="link"
          rel="noreferrer"
          target="_blank"
          href={
            "https://www.google.com/maps/search/?api=1&query=" +
            encodeURIComponent(client.name)
          }
        >
          Szukaj w Mapach ↗
        </a>
      </div>
      <small>
        Wybierz konto i przypisz właściwe lokalizacje. Wybór zapamiętamy w tej
        przeglądarce. Zmiany danych trafiają bezpośrednio do Google.
      </small>
      {session.demo ? (
        <small>Połączenie z wizytówkami jest wyłączone w demo.</small>
      ) : (
        <button
          className="btn"
          disabled={busy}
          onClick={() =>
            run(async () => {
              const res = await call<{ accounts?: Named[] }>(
                session,
                "business",
                "v1/accounts?pageSize=20",
              );
              set(res.accounts || []);
              if (res.accounts?.length) await load(res.accounts[0].name);
              else info("Brak dostępnych kont.");
            })
          }
        >
          Pobierz wizytówki
        </button>
      )}
      {accounts.length > 0 && (
        <select
          disabled={busy}
          value={account}
          onChange={(e) => run(() => load(e.target.value))}
        >
          {accounts.map((a) => (
            <option key={a.name} value={a.name}>
              {a.accountName}
            </option>
          ))}
        </select>
      )}
      {status}
      <small>{result}</small>
      {locations.map((l) => (
        <div key={l.name} className="agenda-item">
          <label className="row">
            <input
              type="checkbox"
              checked={ids.includes(l.name)}
              onChange={(e) => {
                const next = e.target.checked
                  ? [...ids, l.name]
                  : ids.filter((i) => i !== l.name);
                assign(next);
                localStorage.setItem(key, JSON.stringify(next));
              }}
            />
            {l.title} · {l.storefrontAddress?.addressLines?.join(", ")}{" "}
            {l.storefrontAddress?.locality}
          </label>
          {ids.includes(l.name) && (
            <>
              {l.metadata?.mapsUri?.startsWith("https://") && (
                <a
                  href={l.metadata.mapsUri}
                  className="link"
                  target="_blank"
                  rel="noreferrer"
                >
                  Otwórz w Mapach ↗
                </a>
              )}
              <form
                className="hub-form"
                onSubmit={(ev) => {
                  ev.preventDefault();
                  const f = new FormData(ev.currentTarget);
                  const changes: Record<string, unknown> = {};
                  if (f.get("url") !== (l.websiteUri || ""))
                    changes.websiteUri = f.get("url");
                  if (f.get("phone") !== (l.phoneNumbers?.primaryPhone || ""))
                    changes.phoneNumbers = {
                      ...l.phoneNumbers,
                      primaryPhone: f.get("phone"),
                    };
                  if (f.get("description") !== (l.profile?.description || ""))
                    changes.profile = { description: f.get("description") };
                  if (!Object.keys(changes).length) return info("Brak zmian.");
                  if (
                    !confirm(
                      "Opublikować zmiany w wizytówce „" + l.title + "”?",
                    )
                  )
                    return;
                  run(async () => {
                    await call(
                      session,
                      "business",
                      "v1/" +
                        l.name +
                        "?updateMask=" +
                        Object.keys(changes).join(","),
                      changes,
                      "PATCH",
                      true,
                    );
                    info("Wysłano zmiany do Google · " + l.title);
                    await load(account);
                  });
                }}
              >
                <div className="pair">
                  <label>
                    Strona WWW
                    <input type="url" name="url" defaultValue={l.websiteUri} />
                  </label>
                  <label>
                    Telefon
                    <input
                      name="phone"
                      defaultValue={l.phoneNumbers?.primaryPhone}
                    />
                  </label>
                </div>
                <label>
                  Opis
                  <textarea
                    maxLength={750}
                    name="description"
                    defaultValue={l.profile?.description}
                  />
                </label>
                <button className="btn primary" disabled={busy}>
                  Zapisz w Google
                </button>
              </form>
            </>
          )}
        </div>
      ))}
    </>
  );
}
type Tag = {
  name: string;
  type: string;
  paused?: boolean;
  firingTriggerId?: string[];
};
function Tags({ session }: Props) {
  const { run, busy, status } = useAction();
  const [containers, set] = useState<{ path: string; name: string }[]>(),
    [tags, show] = useState<Tag[]>();
  return (
    <>
      <h2>Tagi w opublikowanej wersji GTM</h2>
      <small>
        Odczyt konfiguracji kontenera. Poprawność działania tagów na stronie
        sprawdź w Tag Assistant.
      </small>
      {session.demo ? (
        <small>Dostęp do GTM wymaga zalogowania przez Google.</small>
      ) : (
        <button
          disabled={busy}
          className="btn"
          onClick={() =>
            run(async () => {
              const accounts = await call<{ account?: Named[] }>(
                session,
                "gtm",
                "tagmanager/v2/accounts",
              );
              const list = [];
              for (const a of (accounts.account || []).slice(0, 20)) {
                const result = await call<{
                  container?: {
                    name: string;
                    path: string;
                    publicId: string;
                  }[];
                }>(session, "gtm", "tagmanager/v2/" + a.path + "/containers");
                for (const c of result.container || [])
                  list.push({
                    path: c.path,
                    name: a.name + " · " + c.name + " · " + c.publicId,
                  });
              }
              set(list);
              show(undefined);
            })
          }
        >
          Połącz Tag Manager
        </button>
      )}
      {containers && (
        <select
          disabled={busy}
          defaultValue=""
          aria-label="Kontener GTM"
          onChange={(e) => {
            const path = e.target.value;
            show(undefined);
            if (path)
              run(async () => {
                const r = await call<{ tag?: Tag[] }>(
                  session,
                  "gtm",
                  "tagmanager/v2/" + path + "/versions:live",
                );
                show(r.tag || []);
              });
          }}
        >
          <option value="">
            {containers.length ? "Wybierz kontener" : "Brak kontenerów"}
          </option>
          {containers.map((c) => (
            <option key={c.path} value={c.path}>
              {c.name}
            </option>
          ))}
        </select>
      )}
      {status}
      {tags && (
        <>
          <small>Tagi · {tags.length}</small>
          {tags.map((tag) => (
            <div className="split agenda-item" key={tag.name}>
              <b>{tag.name}</b>
              <small>
                {tag.type} · {tag.paused ? "Wstrzymany" : "Włączony"} · Reguły{" "}
                {tag.firingTriggerId?.join(", ") || "—"}
              </small>
            </div>
          ))}
        </>
      )}
    </>
  );
}
function Drive({ session, client }: Props) {
  const { run, busy, status } = useAction();
  const [folder, set] = useState(
    localStorage.getItem("folder." + session.user!.email + "." + client.id) ||
      "",
  );
  return (
    <>
      <h2>Dokumenty klienta</h2>
      {folder ? (
        <a
          href={
            "https://drive.google.com/drive/folders/" +
            encodeURIComponent(folder)
          }
          target="_blank"
          rel="noreferrer"
        >
          Otwórz folder w Google Drive ↗
        </a>
      ) : (
        <button
          disabled={busy || session.demo}
          className="btn"
          onClick={() =>
            run(async () => {
              const folder = await call<{ id: string }>(
                session,
                "drive",
                "drive/v3/files",
                {
                  name: client.name + " · " + client.domain,
                  mimeType: "application/vnd.google-apps.folder",
                },
              );
              set(folder.id);
              localStorage.setItem(
                "folder." + session.user!.email + "." + client.id,
                folder.id,
              );
            })
          }
        >
          Utwórz prywatny folder w Google Drive
        </button>
      )}
      <small>
        {session.demo ? "Niedostępne w demo. " : ""}Skrót zostanie zapisany
        lokalnie. CRM nie udostępnia folderu klientowi.
      </small>
      {status}
    </>
  );
}

function Monthly({
  data,
  save,
  busy,
  client,
  openTask,
}: Props & {
  data: History;
  save: (url: string, note: string) => void;
  busy: boolean;
}) {
  const labels = {
    clicks: "Kliknięcia",
    impressions: "Wyświetlenia",
    ctr: "CTR (%)",
    position: "Średnia pozycja",
    sessions: "Sesje",
    events: "Kluczowe zdarzenia",
  };
  return (
    <>
      <h2>Wyniki SEO i rekomendacje</h2>
      <small>
        Analiza wewnętrzna · po synchronizacji od 5. dnia miesiąca. Reguły CRM,
        bez przesyłania danych do AI.
      </small>
      {!data.months.length && (
        <p>Brak zamkniętego miesiąca z kompletem danych.</p>
      )}
      {data.months.map(({ month, data: d }, i) => (
        <details key={month} open={i === 0}>
          <summary>
            {month.slice(0, 7)} · porównanie miesiąc do miesiąca
          </summary>
          <div className="metric-table">
            <table>
              <thead>
                <tr>
                  <th>Wskaźnik</th>
                  <th>Poprzedni</th>
                  <th>Analizowany</th>
                </tr>
              </thead>
              <tbody>
                {(Object.keys(labels) as (keyof typeof labels)[]).map((k) => (
                  <tr key={k}>
                    <td>{labels[k]}</td>
                    <td>{d.previous[k] ?? "—"}</td>
                    <td>{d.current[k] ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {d.notes.map((n) => (
            <div className="agenda-item" key={n}>
              {n}
              <button
                className="link"
                onClick={() =>
                  openTask({ client: client.id, title: n, status: 0 })
                }
              >
                Utwórz zadanie
              </button>
            </div>
          ))}
          <b>Konkurencja</b>
          {data.observations
            .filter((r) => r.day.startsWith(month.slice(0, 7)))
            .map((r) => (
              <p key={r.id}>
                <a href={r.data.url} rel="noreferrer" target="_blank">
                  {r.data.url}
                </a>{" "}
                · {r.data.note}
              </p>
            ))}
          {!data.observations.some((r) =>
            r.day.startsWith(month.slice(0, 7)),
          ) && <small>Brak udokumentowanych zmian.</small>}
        </details>
      ))}
      <h2>Obserwacje konkurencji</h2>
      <form
        className="row"
        onSubmit={(ev) => {
          ev.preventDefault();
          const f = new FormData(ev.currentTarget);
          save(String(f.get("url")), String(f.get("note")));
        }}
      >
        <label>
          Źródło
          <input name="url" type="url" required placeholder="https://…" />
        </label>
        <label>
          Zaobserwowana zmiana
          <input required minLength={2} name="note" maxLength={1000} />
        </label>
        <button disabled={busy} className="btn">
          Dodaj obserwację
        </button>
      </form>
      {data.observations.map((r) => (
        <p key={r.id}>
          {r.day} ·{" "}
          <a href={r.data.url} rel="noreferrer" target="_blank">
            {r.data.url}
          </a>{" "}
          · {r.data.note}
        </p>
      ))}
    </>
  );
}
function Keywords({ client, openTask }: Props) {
  const [rows, set] = useState<string[][]>([]),
    [query, filter] = useState("");
  const { run, status } = useAction();
  async function parse(f: File) {
    if (f.size > 5000000) throw Error("Maksymalny rozmiar pliku to 5 MB.");
    const bytes = new Uint8Array(await f.arrayBuffer());
    const lines = new TextDecoder(
      bytes[0] === 255 || bytes[1] === 0 ? "utf-16le" : "utf-8",
    )
      .decode(bytes)
      .split(/\r?\n/);
    const pos = lines.findIndex((l) =>
      /^"?(keyword|słowo kluczowe|fraza)"?[\t;,]/i.test(l.trim()),
    );
    if (pos < 0)
      throw Error(
        "Nie znaleziono kolumny Keyword lub Słowo kluczowe w eksporcie CSV.",
      );
    const sep = lines[pos].includes("\t")
      ? "\t"
      : lines[pos].includes(";")
        ? ";"
        : ",";
    const result = lines
      .slice(pos, pos + 10001)
      .filter((l) => l.trim())
      .map((line) => {
        const cells = [""];
        let quote = false;
        for (let i = 0; i < line.length; i++) {
          const c = line[i];
          if (c === '"') {
            if (quote && line[i + 1] === '"') {
              cells[cells.length - 1] += '"';
              i++;
            } else quote = !quote;
          } else if (c === sep && !quote) cells.push("");
          else cells[cells.length - 1] += c;
        }
        return cells;
      });
    set(result);
    filter("");
  }
  const list = rows
    .slice(1)
    .filter((r) => r[0].toLowerCase().includes(query.toLowerCase()));
  return (
    <>
      <h2>Google Keyword Planner</h2>
      <small>
        Wczytaj eksport CSV lub TSV. Plik zostaje w pamięci karty do opuszczenia
        zakładki. Limit 10 000 fraz.
      </small>
      <input
        aria-label="Import fraz"
        type="file"
        accept=".csv,.tsv,.txt"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) run(() => parse(f));
        }}
      />
      {status}
      {rows.length > 0 && (
        <>
          <input
            placeholder="Szukaj frazy"
            value={query}
            onChange={(e) => filter(e.target.value)}
          />
          <small>Wyniki · {list.length} · podgląd pierwszych 200</small>
          <div className="metric-table">
            <table>
              <thead>
                <tr>
                  <th>Zadanie</th>
                  {rows[0].map((x, i) => (
                    <th key={i}>{x}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {list.slice(0, 200).map((r, i) => (
                  <tr key={i}>
                    <td>
                      <button
                        className="link"
                        onClick={() =>
                          openTask({
                            client: client.id,
                            title: "Analiza frazy · " + r[0],
                            status: 0,
                          })
                        }
                      >
                        Dodaj
                      </button>
                    </td>
                    {r.map((v, j) => (
                      <td key={j}>{v}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
