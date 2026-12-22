import { useState, useEffect, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  Copy,
  FolderOpen,
  Plus,
  Printer,
  Save,
  Trash2,
  Check,
  FileText,
} from "lucide-react";
import {
  type T,
  type Lang,
  type Client,
  api,
  asDate,
  iso,
  shift,
  message,
} from "./model";
import { Dialog } from "./Dialog";
import { Remove } from "./forms";
import { useRequest } from "./projects";
import "./offers.css";

type Props = {
  t: T;
  lang: Lang;
  projects: Client[];
  company: string;
  companies: string[];
  brand: ReactNode;
  leaveOffer: { current: (() => boolean) | null };
};
type Line = {
  service: string;
  quantity: number;
  price: string;
  period: "once" | "monthly";
};
type Draft = {
  company: string;
  recipient: string;
  domain: string;
  title: string;
  expires: string;
  currency: string;
  lines: Line[];
  notes: string;
  id?: number;
  revision?: number;
};
type Saved = Omit<Draft, "lines"> & {
  id: number;
  revision: number;
  lines: (Omit<Line, "price"> & { price: number })[];
};
type List = {
  rows: Pick<
    Saved,
    "id" | "title" | "recipient" | "company" | "domain" | "expires"
  >[];
  more: boolean;
};
const line = (service = "", period: Line["period"] = "monthly"): Line => ({
  service,
  period,
  quantity: 1,
  price: "",
});
const cents = (price: string) =>
  Math.round(Number(price.replace(",", ".")) * 100) || 0;
const value = (l: Line) => cents(l.price) * l.quantity;
const catalog = (t: T) => [
  line(
    t("Audyt SEO", "SEO audit", "Auditoría SEO", "SEO-Audit", "Audit SEO"),
    "once",
  ),
  line(
    t(
      "Obsługa SEO",
      "SEO management",
      "Gestión SEO",
      "SEO-Betreuung",
      "Servicii SEO",
    ),
  ),
  line(
    t(
      "Treści SEO",
      "SEO content",
      "Contenido SEO",
      "SEO-Inhalte",
      "Conținut SEO",
    ),
  ),
  line(
    t(
      "Linkowanie zewnętrzne",
      "Link building",
      "Enlaces externos",
      "Linkaufbau",
      "Linkuri externe",
    ),
  ),
  line(
    t("Analityka", "Analytics", "Analítica", "Webanalyse", "Analiză"),
    "once",
  ),
];
function blank(company: string, t: T): Draft {
  return {
    company,
    title: t(
      "Oferta współpracy SEO",
      "SEO proposal",
      "Propuesta SEO",
      "SEO-Angebot",
      "Ofertă SEO",
    ),
    recipient: "",
    domain: "",
    expires: shift(iso(), 14),
    currency: "PLN",
    lines: catalog(t).slice(0, 2),
    notes: "",
  };
}
function Archive({
  company,
  t,
  lang,
  open,
}: {
  company: string;
  t: T;
  lang: Lang;
  open: (s: Saved) => void;
}) {
  const [q, search] = useState(""),
    [page, move] = useState(1),
    [data, set] = useState<List>(),
    [error, fail] = useState("");
  const request = useRequest(t);
  useEffect(() => {
    let active = true;
    set(undefined);
    fail("");
    const timer = setTimeout(
      () =>
        api<List>(
          "offers?" + new URLSearchParams({ company, q, page: String(page) }),
        )
          .then((res) => {
            if (active) set(res);
          })
          .catch((e) => {
            if (active) fail(message(t, e));
          }),
      150,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [q, page, company]);
  return (
    <>
      <h2>
        {t(
          "Zapisane oferty",
          "Saved proposals",
          "Ofertas guardadas",
          "Gespeicherte Angebote",
          "Oferte salvate",
        )}
      </h2>
      <input
        type="search"
        maxLength={200}
        value={q}
        placeholder={t(
          "Szukaj po kliencie, domenie lub tytule",
          "Search client, domain or title",
          "Buscar cliente, dominio o título",
          "Kunde, Domain oder Titel suchen",
          "Caută client, domeniu sau titlu",
        )}
        onChange={(e) => {
          search(e.target.value);
          move(1);
        }}
      />
      {(error || request.error) && (
        <p role="alert" className="error">
          {error || request.error}
        </p>
      )}
      <div className="offer-archive">
        {data?.rows.map((r) => (
          <button
            type="button"
            className="split"
            key={r.id}
            disabled={request.busy}
            onClick={async () => {
              const offer = await request.run(() =>
                api<Saved>("offers/" + r.id),
              );
              if (offer) open(offer);
            }}
          >
            <span>
              <b>{r.recipient}</b> · {r.title}
              <small>
                {r.company} · {r.domain && r.domain + " · "}
                {asDate(r.expires).toLocaleDateString(lang)}
              </small>
            </span>
            <ChevronRight size={17} />
          </button>
        ))}
        {data && !data.rows.length && (
          <p>
            {t(
              "Brak ofert",
              "No proposals",
              "Sin ofertas",
              "Keine Angebote",
              "Nicio ofertă",
            )}
          </p>
        )}
      </div>
      {(page > 1 || data?.more) && (
        <div className="split">
          <button
            className="circle"
            aria-label="←"
            disabled={page === 1}
            onClick={() => move(page - 1)}
          >
            <ArrowLeft size={16} />
          </button>
          {page}
          <button
            className="circle"
            aria-label="→"
            disabled={!data?.more}
            onClick={() => move(page + 1)}
          >
            <ArrowRight size={16} />
          </button>
        </div>
      )}
    </>
  );
}

export function Offers({
  company,
  companies,
  projects,
  t,
  lang,
  brand,
  leaveOffer,
}: Props) {
  const initial = () => blank(company || companies[0], t);
  const [draft, set] = useState<Draft>(initial),
    [archive, show] = useState(false),
    [dirty, mark] = useState(false),
    [source, choose] = useState(0);
  const { busy, run, error, fail } = useRequest(t);
  const d = draft;
  const canReplace = () =>
    !dirty ||
    confirm(
      t(
        "Porzucić niezapisane zmiany?",
        "Discard unsaved changes?",
        "¿Descartar cambios sin guardar?",
        "Ungespeicherte Änderungen verwerfen?",
        "Renunți la modificările nesalvate?",
      ),
    );
  useEffect(() => {
    if (!dirty) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    leaveOffer.current = canReplace;
    window.addEventListener("beforeunload", warn);
    return () => {
      leaveOffer.current = null;
      window.removeEventListener("beforeunload", warn);
    };
  }, [dirty, lang, leaveOffer]);
  function replace(next: Draft) {
    set(next);
    mark(false);
    choose(0);
    show(false);
    fail("");
  }
  function update(data: Partial<Draft>) {
    set({ ...d, ...data });
    mark(true);
    fail("");
  }
  function editLine(index: number, change: Partial<Line>) {
    update({
      lines: d.lines.map((l, i) => (i === index ? { ...l, ...change } : l)),
    });
  }
  async function save() {
    const body = {
      ...d,
      lines: d.lines.map((l) => ({ ...l, price: cents(l.price) })),
    };
    const result = await run(() =>
      api<{ id: number; revision: number }>(
        d.id ? "offers/" + d.id : "offers",
        body,
        d.id ? "PUT" : "POST",
      ),
    );
    if (result) {
      set({ ...d, ...result });
      mark(false);
    }
  }
  async function remove() {
    if (
      await run(() =>
        api<boolean>(
          "offers/" + d.id + "?revision=" + d.revision,
          undefined,
          "DELETE",
        ),
      )
    )
      replace(initial());
  }
  const money = (n: number) =>
    (n / 100).toLocaleString(lang, { style: "currency", currency: d.currency });
  const once = t(
    "Jednorazowo",
    "One-time",
    "Pago único",
    "Einmalig",
    "O singură dată",
  );
  const monthly = t("Miesięcznie", "Monthly", "Mensual", "Monatlich", "Lunar");
  const recipient = t(
    "Odbiorca",
    "Recipient",
    "Destinatario",
    "Empfänger",
    "Destinatar",
  );
  const expiry = t(
    "Ważna do",
    "Valid until",
    "Válida hasta",
    "Gültig bis",
    "Valabilă până la",
  );
  const scope = t(
    "Zakres usług",
    "Services",
    "Servicios",
    "Leistungen",
    "Servicii",
  );
  const qty = t("Ilość", "Qty", "Cant.", "Anzahl", "Cant.");
  const unit = t(
    "Cena netto",
    "Net price",
    "Precio neto",
    "Nettopreis",
    "Preț net",
  );
  const period = t(
    "Rozliczenie",
    "Billing",
    "Facturación",
    "Abrechnung",
    "Facturare",
  );
  const terms = t(
    "Warunki współpracy",
    "Terms",
    "Condiciones",
    "Bedingungen",
    "Condiții",
  );
  const newLabel = t(
    "Nowa oferta",
    "New proposal",
    "Nueva oferta",
    "Neues Angebot",
    "Ofertă nouă",
  );
  const stored = t("Zapisane", "Saved", "Guardadas", "Gespeichert", "Salvate");
  const total = (p: Line["period"]) =>
    d.lines.filter((l) => l.period === p).reduce((s, l) => s + value(l), 0);
  const printLabel = t(
    "Drukuj / PDF",
    "Print / PDF",
    "Imprimir / PDF",
    "Drucken / PDF",
    "Tipărire / PDF",
  );
  return (
    <div className="offers">
      <header>
        <h1>
          {t(
            "Generator ofert",
            "Proposal builder",
            "Generador de ofertas",
            "Angebotsgenerator",
            "Generator de oferte",
          )}
        </h1>
        <div className="row">
          <button className="btn" disabled={busy} onClick={() => show(true)}>
            <FolderOpen size={16} />
            {stored}
          </button>
          <button
            className="btn"
            disabled={busy}
            onClick={() => {
              if (canReplace()) replace(initial());
            }}
          >
            <Plus size={16} />
            {newLabel}
          </button>
        </div>
      </header>
      <form
        className="offer-layout"
        onSubmit={(e) => {
          e.preventDefault();
          if (busy) return;
          if ((e.nativeEvent as SubmitEvent).submitter?.id === "print-offer")
            window.print();
          else save();
        }}
      >
        <fieldset className="offer-fields" disabled={busy}>
          <section className="card">
            <h2>
              {t(
                "Dane oferty",
                "Proposal details",
                "Datos de la oferta",
                "Angebotsdaten",
                "Detalii ofertă",
              )}
            </h2>
            <div className="offer-grid">
              <label>
                {t("Firma", "Company", "Empresa", "Firma", "Companie")}
                <select
                  value={d.company}
                  disabled={!!d.id || !!company}
                  onChange={(e) => {
                    choose(0);
                    update({
                      company: e.target.value,
                      ...(source ? { recipient: "", domain: "" } : {}),
                    });
                  }}
                >
                  {companies.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label>
                {t(
                  "Klient z CRM",
                  "CRM client",
                  "Cliente del CRM",
                  "CRM-Kunde",
                  "Client CRM",
                )}
                <select
                  value={source}
                  onChange={(e) => {
                    const item = projects.find((c) => c.id === +e.target.value);
                    choose(item?.id || 0);
                    update({
                      recipient: item?.name || "",
                      domain: item?.domain || "",
                      company: item?.company || d.company,
                    });
                  }}
                >
                  <option value="0">
                    {t(
                      "Wpisz ręcznie",
                      "Enter manually",
                      "Introducir manualmente",
                      "Manuell eingeben",
                      "Introdu manual",
                    )}
                  </option>
                  {projects
                    .filter((c) => !d.id || d.company === c.company)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} · {c.domain}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                {recipient}
                <input
                  name="recipient"
                  required
                  pattern=".*\S.*"
                  maxLength={200}
                  value={d.recipient}
                  placeholder={t(
                    "Nazwa klienta",
                    "Client name",
                    "Nombre del cliente",
                    "Kundenname",
                    "Nume client",
                  )}
                  onChange={(e) => {
                    choose(0);
                    update({ recipient: e.target.value });
                  }}
                />
              </label>
              <label>
                {t("Domena", "Domain", "Dominio", "Domain", "Domeniu")}
                <input
                  name="domain"
                  maxLength={255}
                  value={d.domain}
                  placeholder="example.com"
                  onChange={(e) => {
                    choose(0);
                    update({ domain: e.target.value });
                  }}
                />
              </label>
              <label className="wide">
                {t("Tytuł oferty", "Title", "Título", "Titel", "Titlu")}
                <input
                  required
                  name="title"
                  pattern=".*\S.*"
                  maxLength={180}
                  value={d.title}
                  onChange={(e) => update({ title: e.target.value })}
                />
              </label>
              <label>
                {expiry}
                <input
                  type="date"
                  required
                  name="expires"
                  value={d.expires}
                  onChange={(e) => update({ expires: e.target.value })}
                />
              </label>
              <label>
                {t("Waluta", "Currency", "Moneda", "Währung", "Moneda")}
                <select
                  name="currency"
                  value={d.currency}
                  onChange={(e) => update({ currency: e.target.value })}
                >
                  {["PLN", "EUR", "USD"].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
            </div>
          </section>
          <section className="card">
            <h2>{scope}</h2>
            <div className="offer-presets">
              {catalog(t).map((l) => (
                <button
                  type="button"
                  key={l.service}
                  disabled={d.lines.length >= 50}
                  onClick={() => update({ lines: [...d.lines, l] })}
                >
                  <Plus size={13} />
                  {l.service}
                </button>
              ))}
            </div>
            {d.lines.map((l, i) => (
              <div key={i} className="offer-line">
                <div className="row wide">
                  <input
                    aria-label={
                      t(
                        "Usługa",
                        "Service",
                        "Servicio",
                        "Leistung",
                        "Serviciu",
                      ) +
                      " " +
                      (i + 1)
                    }
                    name="service"
                    required
                    pattern=".*\S.*"
                    maxLength={200}
                    value={l.service}
                    placeholder={t(
                      "Nazwa usługi",
                      "Service name",
                      "Nombre del servicio",
                      "Leistungsname",
                      "Nume serviciu",
                    )}
                    onChange={(e) => editLine(i, { service: e.target.value })}
                  />
                  <button
                    type="button"
                    className="circle danger"
                    disabled={d.lines.length === 1}
                    aria-label={
                      t(
                        "Usuń pozycję",
                        "Remove item",
                        "Eliminar elemento",
                        "Posten entfernen",
                        "Șterge poziția",
                      ) +
                      " " +
                      (i + 1)
                    }
                    onClick={() =>
                      update({
                        lines: d.lines.filter((_, index) => index !== i),
                      })
                    }
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
                <label>
                  {qty}
                  <input
                    required
                    type="number"
                    min="1"
                    max="9999"
                    name="quantity"
                    value={l.quantity || ""}
                    onChange={(e) =>
                      editLine(i, { quantity: Number(e.target.value) })
                    }
                  />
                </label>
                <label>
                  {unit}
                  <input
                    required
                    inputMode="decimal"
                    pattern="[0-9]{1,7}([.,][0-9]{1,2})?"
                    placeholder="0,00"
                    name="price"
                    value={l.price}
                    onChange={(e) => editLine(i, { price: e.target.value })}
                  />
                </label>
                <label>
                  {period}
                  <select
                    value={l.period}
                    name="period"
                    onChange={(e) =>
                      editLine(i, { period: e.target.value as Line["period"] })
                    }
                  >
                    <option value="once">{once}</option>
                    <option value="monthly">{monthly}</option>
                  </select>
                </label>
              </div>
            ))}
            <button
              type="button"
              className="link"
              disabled={d.lines.length >= 50}
              onClick={() => update({ lines: [...d.lines, line()] })}
            >
              <Plus size={16} />
              {t(
                "Dodaj pozycję",
                "Add item",
                "Añadir elemento",
                "Posten hinzufügen",
                "Adaugă poziție",
              )}
            </button>
            <label className="offer-notes">
              {terms}
              <textarea
                rows={4}
                maxLength={8000}
                value={d.notes}
                onChange={(e) => update({ notes: e.target.value })}
              />
            </label>
          </section>
        </fieldset>
        <div className="offer-side">
          <div className="split offer-toolbar">
            <span className="row">
              {d.id && !dirty ? (
                <>
                  <Check size={16} />
                  {t("Zapisano", "Saved", "Guardada", "Gespeichert", "Salvat")}
                </>
              ) : (
                <>
                  <FileText size={16} />
                  {t(
                    "Podgląd",
                    "Preview",
                    "Vista previa",
                    "Vorschau",
                    "Previzualizare",
                  )}
                </>
              )}
            </span>
            <div className="row">
              <button
                className="btn primary"
                type="submit"
                disabled={busy || (!!d.id && !dirty)}
              >
                <Save size={16} />
                {t("Zapisz", "Save", "Guardar", "Speichern", "Salvează")}
              </button>
              <button
                className="btn"
                type="submit"
                id="print-offer"
                disabled={busy}
              >
                <Printer size={16} />
                {printLabel}
              </button>
            </div>
          </div>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <article className="card offer-sheet">
            <div className="split offer-head">
              {brand}
              {d.company !== "Adamczyk.TOP" && <span>{d.company}</span>}
            </div>
            <div className="offer-hero">
              <h2>{d.title}</h2>
              <strong>{d.recipient || recipient}</strong>
              {d.domain && <span>{d.domain}</span>}
              <small>
                {expiry} ·{" "}
                {d.expires && asDate(d.expires).toLocaleDateString(lang)}
              </small>
            </div>
            <h3>{scope}</h3>
            {d.lines.map((l, i) => (
              <div className="quote-item" key={i}>
                <div>
                  <b>{l.service}</b>
                  <small>
                    {l.period === "once" ? once : monthly} · {l.quantity} ×{" "}
                    {money(cents(l.price))}
                  </small>
                </div>
                <b>{money(value(l))}</b>
              </div>
            ))}
            <div className="offer-totals">
              {(["once", "monthly"] as const).map(
                (p) =>
                  d.lines.some((l) => l.period === p) && (
                    <div key={p} className="split">
                      <span>{p === "once" ? once : monthly}</span>
                      <b data-total={p}>{money(total(p))}</b>
                    </div>
                  ),
              )}
              <small>
                {t(
                  "Wszystkie kwoty netto",
                  "All prices exclude tax",
                  "Importes sin impuestos",
                  "Alle Beträge netto",
                  "Toate prețurile sunt nete",
                )}
              </small>
            </div>
            {d.notes.trim() && (
              <>
                <h3>{terms}</h3>
                <p>{d.notes}</p>
              </>
            )}
          </article>
          {d.id && (
            <div className="split offer-manage">
              <button
                type="button"
                className="btn"
                disabled={busy}
                onClick={() => {
                  update({
                    id: undefined,
                    revision: undefined,
                    expires: shift(iso(), 14),
                  });
                  choose(0);
                }}
              >
                <Copy size={16} />
                {t(
                  "Utwórz kopię",
                  "Create copy",
                  "Crear copia",
                  "Kopie erstellen",
                  "Creează copie",
                )}
              </button>
              {!busy && <Remove t={t} onRemove={remove} />}
            </div>
          )}
        </div>
      </form>
      {archive && (
        <Dialog close={() => show(false)}>
          <Archive
            {...{ company, t, lang }}
            open={(offer) => {
              if (canReplace())
                replace({
                  ...offer,
                  lines: offer.lines.map((l) => ({
                    ...l,
                    price: (l.price / 100).toFixed(2),
                  })),
                });
            }}
          />
        </Dialog>
      )}
    </div>
  );
}
