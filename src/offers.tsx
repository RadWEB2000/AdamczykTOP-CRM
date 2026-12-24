import { useState, useEffect } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  Copy,
  Download,
  Mail,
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
import { CompanyLogo } from "./Brand";
import { OfferEmail, Sections } from "./OfferEditors";
import {
  startingSections,
  packages,
  packageDescription,
  type OfferContent,
  type Proposal,
} from "./offerContent";
import { Remove } from "./forms";
import { useRequest } from "./projects";
import "./offers.css";

type Props = {
  t: T;
  lang: Lang;
  projects: Client[];
  company: string;
  companies: string[];
  author: string;
  leaveOffer: { current: (() => boolean) | null };
};
type Line = {
  service: string;
  description?: string;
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
  content: OfferContent;
  notes: string;
  id?: number;
  revision?: number;
};
type Saved = Omit<Draft, "lines" | "content"> & {
  content: OfferContent | null;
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
function blank(company: string, t: T, author: string): Draft {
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
    content: { author, sections: startingSections(t) },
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
  author,
  leaveOffer,
}: Props) {
  const initial = () => blank(company || companies[0], t, author);
  const [draft, set] = useState<Draft>(initial),
    [archive, show] = useState(false),
    [mail, showMail] = useState(false),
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
  function updateContent(change: Partial<OfferContent>) {
    update({ content: { ...d.content, ...change } });
  }
  const packageName = (name: string) =>
    t("Pakiet SEO", "SEO package", "Paquete SEO", "SEO-Paket", "Pachet SEO") +
    " " +
    name;
  function addPackage(name: string) {
    const p = packages.find((p) => p.name === name);
    if (!p) return;
    const item = {
      ...line(packageName(p.name)),
      description: packageDescription(p, lang, t),
    };
    const empty = d.lines.findIndex(
      (l) =>
        l.service === catalog(t)[1].service &&
        !l.price &&
        !l.description &&
        l.quantity === 1 &&
        l.period === "monthly",
    );
    if (empty < 0) update({ lines: [...d.lines, item] });
    else editLine(empty, item);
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
  const printLabel = t("Drukuj", "Print", "Imprimir", "Drucken", "Tipărește");
  const complete = (l: Line) =>
    /^[0-9]{1,7}([.,][0-9]{1,2})?$/.test(l.price) && l.quantity > 0;
  const proposal: Proposal = {
    company: d.company,
    recipient: d.recipient,
    domain: d.domain,
    title: d.title,
    author: d.content.author,
    validity: d.expires
      ? expiry + " · " + asDate(d.expires).toLocaleDateString(lang)
      : "",
    sections: d.content.sections.filter((s) => s.body.trim()),
    scope,
    items: d.lines.map((l) => ({
      name: l.service,
      description: l.description || "",
      detail:
        (l.period === "once" ? once : monthly) +
        " · " +
        l.quantity +
        " × " +
        (complete(l) ? money(cents(l.price)) : "—"),
      amount: complete(l) ? money(value(l)) : "—",
    })),
    totals: (["once", "monthly"] as const)
      .filter((period) => d.lines.some((l) => l.period === period))
      .map((period) => ({
        period,
        label: period === "once" ? once : monthly,
        amount: d.lines.every((l) => l.period !== period || complete(l))
          ? money(total(period))
          : "—",
      })),
    tax: t(
      "Wszystkie kwoty netto",
      "All prices exclude tax",
      "Importes sin impuestos",
      "Alle Beträge netto",
      "Toate prețurile sunt nete",
    ),
    terms,
    notes: d.notes,
  };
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
          <button
            className="btn"
            disabled={busy}
            onClick={() => showMail(true)}
          >
            <Mail size={16} />
            {t(
              "Wzór maila",
              "Email template",
              "Plantilla de correo",
              "E-Mail-Vorlage",
              "Model de e-mail",
            )}
          </button>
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
          const action = (e.nativeEvent as SubmitEvent).submitter?.id;
          if (action === "print-offer") window.print();
          else if (action === "download-offer")
            run(async () => {
              const { downloadOffer } = await import("./offerPdf");
              await downloadOffer(proposal);
            });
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
              <label className="wide">
                {t(
                  "Opiekun oferty",
                  "Prepared by",
                  "Preparado por",
                  "Ansprechpartner",
                  "Responsabil",
                )}
                <input
                  name="author"
                  maxLength={200}
                  value={d.content.author}
                  onChange={(e) => updateContent({ author: e.target.value })}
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
          <Sections
            sections={d.content.sections}
            change={(sections) => updateContent({ sections })}
            t={t}
          />
          <section className="card">
            <h2>{scope}</h2>
            <select
              className="offer-package"
              aria-label={t(
                "Pakiet SEO",
                "SEO package",
                "Paquete SEO",
                "SEO-Paket",
                "Pachet SEO",
              )}
              value=""
              disabled={d.lines.length >= 50}
              onChange={(e) => addPackage(e.target.value)}
            >
              <option value="" disabled>
                {t(
                  "Wybierz pakiet SEO",
                  "Choose SEO package",
                  "Elegir paquete SEO",
                  "SEO-Paket wählen",
                  "Alege pachet SEO",
                )}
              </option>
              {packages.map((p) => (
                <option key={p.name} value={p.name}>
                  {p.name}
                  {p.budget && " · " + p.budget + " PLN"}
                </option>
              ))}
            </select>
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
                <textarea
                  className="wide"
                  name="description"
                  rows={l.description ? 2 : 1}
                  maxLength={1200}
                  aria-label={
                    t(
                      "Opis usługi",
                      "Service description",
                      "Descripción",
                      "Beschreibung",
                      "Descriere",
                    ) +
                    " " +
                    (i + 1)
                  }
                  placeholder={t(
                    "Co obejmuje usługa?",
                    "What's included?",
                    "¿Qué incluye?",
                    "Was ist enthalten?",
                    "Ce include?",
                  )}
                  value={l.description || ""}
                  onChange={(e) => editLine(i, { description: e.target.value })}
                />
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
                name="notes"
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
                id="download-offer"
                disabled={busy}
              >
                <Download size={16} />
                {t(
                  "Pobierz PDF",
                  "Download PDF",
                  "Descargar PDF",
                  "PDF laden",
                  "Descarcă PDF",
                )}
              </button>
              <button
                className="circle"
                type="submit"
                id="print-offer"
                title={printLabel}
                aria-label={printLabel}
                disabled={busy}
              >
                <Printer size={16} />
              </button>
            </div>
          </div>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <article className="card offer-sheet" key={d.id}>
            <div className="split offer-head">
              <CompanyLogo company={proposal.company} />
              <span>{proposal.validity}</span>
            </div>
            <div className="offer-hero">
              <h2>{proposal.title}</h2>
              <strong>{proposal.recipient || recipient}</strong>
              {proposal.domain && <span>{proposal.domain}</span>}
            </div>
            {proposal.sections.map((s, i) => (
              <section key={i}>
                {s.heading && <h3>{s.heading}</h3>}
                <p>{s.body}</p>
              </section>
            ))}
            <h3>{proposal.scope}</h3>
            {proposal.items.map((item, i) => (
              <div className="quote-item" key={i}>
                <div>
                  <b>{item.name}</b>
                  {item.description && <p>{item.description}</p>}
                  <small>{item.detail}</small>
                </div>
                <b>{item.amount}</b>
              </div>
            ))}
            <div className="offer-totals">
              {proposal.totals.map(({ period, label, amount }) => (
                <div key={period} className="split">
                  <span>{label}</span>
                  <b data-total={period}>{amount}</b>
                </div>
              ))}
              <small>{proposal.tax}</small>
            </div>
            {proposal.notes.trim() && (
              <>
                <h3>{proposal.terms}</h3>
                <p>{proposal.notes}</p>
              </>
            )}
            {proposal.author && (
              <div className="offer-signature">
                <b>{proposal.author}</b> · {proposal.company}
              </div>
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
      {mail && (
        <OfferEmail
          proposal={proposal}
          content={d.content}
          update={updateContent}
          close={() => showMail(false)}
          t={t}
        />
      )}
      {archive && (
        <Dialog close={() => show(false)}>
          <Archive
            {...{ company, t, lang }}
            open={(offer) => {
              if (canReplace())
                replace({
                  ...offer,
                  content: offer.content ?? { author: "", sections: [] },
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
