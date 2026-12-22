import type { T } from "./model";
import { CopyText } from "./CopyText";

export type Brief = Partial<
  Record<
    | "period"
    | "kind"
    | "length"
    | "secondary"
    | "headings"
    | "internal"
    | "image"
    | "metaTitle"
    | "metaDescription"
    | "comment",
    string
  >
>;
export type Optimization = {
  period?: string;
  status?: number;
  rewrite?: boolean;
  redirect?: string;
  instruction?: string;
};
export const monthName = (t: T) =>
  t(
    "Miesiąc planu",
    "Plan month",
    "Mes del plan",
    "Planmonat",
    "Luna planului",
  );
export const pageStages = (t: T) => [
  t("Do analizy", "To analyze", "Por analizar", "Zu prüfen", "De analizat"),
  t("Zaplanowano", "Planned", "Planificado", "Geplant", "Planificat"),
  t("W trakcie", "In progress", "En curso", "In Arbeit", "În lucru"),
  t("Wdrożono", "Implemented", "Implementado", "Umgesetzt", "Implementat"),
  t(
    "Do weryfikacji",
    "To verify",
    "Por verificar",
    "Zur Prüfung",
    "De verificat",
  ),
  t("Zweryfikowano", "Verified", "Verificado", "Verifiziert", "Verificat"),
  t(
    "Do poprawki",
    "Needs changes",
    "Por corregir",
    "Zu korrigieren",
    "De corectat",
  ),
  t("Odrzucono", "Rejected", "Rechazado", "Abgelehnt", "Respins"),
  t(
    "Do aktualizacji",
    "Needs update",
    "Por actualizar",
    "Zu aktualisieren",
    "De actualizat",
  ),
];
export function Generated({
  t,
  title,
  text,
}: {
  t: T;
  title: string;
  text: string;
}) {
  if (!text) return null;
  return (
    <div className="generated">
      <div className="split">
        <strong>{title}</strong>
        <CopyText {...{ text, t }} />
      </div>
      <p>{text}</p>
    </div>
  );
}

export function BriefFields({
  t,
  brief: b,
  set,
  values: v,
}: {
  t: T;
  brief: Brief;
  set: (b: Brief) => void;
  values: Record<string, string>;
}) {
  const names = {
    kind: t(
      "Typ treści",
      "Content type",
      "Tipo de contenido",
      "Inhaltstyp",
      "Tip conținut",
    ),
    length: t("Długość", "Length", "Longitud", "Länge", "Lungime"),
    secondary: t(
      "Pomocnicze słowa kluczowe",
      "Secondary keywords",
      "Palabras secundarias",
      "Nebenkeywords",
      "Cuvinte secundare",
    ),
    headings: t(
      "Nagłówki",
      "Headings",
      "Encabezados",
      "Überschriften",
      "Titluri",
    ),
    internal: t(
      "Linkowanie wewnętrzne",
      "Internal links",
      "Enlaces internos",
      "Interne Links",
      "Linkuri interne",
    ),
    image: t("Zdjęcie", "Image", "Imagen", "Bild", "Imagine"),
    metaTitle: "Meta title",
    metaDescription: "Meta description",
    comment: t("Komentarz", "Comment", "Comentario", "Kommentar", "Comentariu"),
  };
  const image = b.image?.replace(/Nazwa:|Alt:|Title:|\s/g, "") ? b.image : "";
  const generated = [
    ["Tytuł", v.title],
    ["Typ", b.kind],
    ["Długość", b.length],
    ["Główne słowo kluczowe", v.keyword],
    ["Pomocnicze słowa kluczowe", b.secondary],
    ["Nagłówki", b.headings],
    ["Meta title", b.metaTitle],
    ["Meta description", b.metaDescription],
    ["Zdjęcie", image],
  ]
    .filter(([, value]) => value?.trim())
    .map(
      ([label, value]) =>
        label +
        (label === "Nagłówki" || label === "Zdjęcie" ? ":\n" : ": ") +
        value,
    )
    .join("\n\n");
  const status = Number(v.status || 0);
  const note = [3, 4, 9, 11].includes(status)
    ? "Publikacja: " + (v.target || "")
    : status === 2
      ? "Główne słowo kluczowe: " + (v.keyword || "")
      : "";
  return (
    <>
      <div className="pair">
        <label>
          {monthName(t)}
          <input
            type="month"
            name="period"
            value={b.period || ""}
            onChange={(e) => set({ ...b, period: e.target.value })}
          />
        </label>
        <label>
          {names.kind}
          <input
            name="kind"
            list="content-types"
            value={b.kind || ""}
            onChange={(e) => set({ ...b, kind: e.target.value })}
          />
        </label>
        <datalist id="content-types">
          {[
            "Wpis blogowy",
            "Strona",
            "Art. sponsorowany",
            "Google Moja Firma",
            "Kategoria",
            "Produkt",
          ].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </datalist>
      </div>
      <div className="pair">
        {(
          [
            "length",
            "secondary",
            "headings",
            "internal",
            "metaTitle",
            "metaDescription",
            "image",
            "comment",
          ] as const
        ).map((key) => {
          const props = {
            name: key,
            value: b[key] || "",
            onChange: (
              e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
            ) => set({ ...b, [key]: e.target.value }),
            maxLength: 10000,
          };
          return (
            <label key={key}>
              {names[key]}{" "}
              {key.startsWith("meta") && <em>{b[key]?.length || 0}</em>}
              {key === "length" || key === "secondary" ? (
                <input {...props} />
              ) : (
                <textarea
                  rows={3}
                  {...props}
                  placeholder={key === "image" ? "Nazwa:\nAlt:\nTitle:" : ""}
                />
              )}
            </label>
          );
        })}
      </div>
      <Generated t={t} title="Brief" text={generated} />
      <Generated
        t={t}
        title={t("Notatka", "Note", "Nota", "Notiz", "Notă")}
        text={
          note
            ? "Tytuł: " +
              v.title +
              " | Tekst: " +
              (v.document || "") +
              " | " +
              note
            : ""
        }
      />
    </>
  );
}
export function PagePlan({
  t,
  plan: p,
  set,
  items,
  url,
  readOnly,
}: {
  t: T;
  plan: Optimization;
  set: (p: Optimization) => void;
  items: { label: string; detail: string }[];
  url: string;
  readOnly: boolean;
}) {
  const note = [
    "Adres: " + url,
    ...items
      .filter((x) => x.detail.trim())
      .map(
        (x) =>
          x.label +
          (/nagłówki|linkowanie wewnętrzne/i.test(x.label) ? ":\n" : ": ") +
          x.detail,
      ),
    "Optymalizacja treści: " + (p.rewrite ? "Tak" : "Nie"),
    p.redirect ? "Przekierowanie: " + p.redirect : "",
  ]
    .filter(Boolean)
    .join("\n\n");
  return (
    <>
      {!readOnly && (
        <>
          <div className="pair">
            <label>
              Status
              <select
                name="status"
                value={p.status || 0}
                onChange={(e) => set({ ...p, status: +e.target.value })}
              >
                {pageStages(t).map((s, i) => (
                  <option value={i} key={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {monthName(t)}
              <input
                name="period"
                type="month"
                value={p.period || ""}
                onChange={(e) => set({ ...p, period: e.target.value })}
              />
            </label>
          </div>
          <div className="pair">
            <label>
              {t(
                "Przekierowanie",
                "Redirect",
                "Redirección",
                "Weiterleitung",
                "Redirecționare",
              )}
              <input
                name="redirect"
                value={p.redirect || ""}
                onChange={(e) => set({ ...p, redirect: e.target.value })}
              />
            </label>
            <label className="row">
              <input
                type="checkbox"
                checked={!!p.rewrite}
                onChange={(e) => set({ ...p, rewrite: e.target.checked })}
              />
              {t(
                "Optymalizacja treści",
                "Content optimization",
                "Optimización de contenido",
                "Inhaltsoptimierung",
                "Optimizare conținut",
              )}
            </label>
          </div>
          <label>
            {t(
              "Polecenie optymalizacji",
              "Optimization instructions",
              "Instrucciones",
              "Anweisung",
              "Instrucțiuni",
            )}
            <textarea
              value={p.instruction || ""}
              onChange={(e) => set({ ...p, instruction: e.target.value })}
            />
          </label>
        </>
      )}
      {readOnly && (
        <p>
          {pageStages(t)[p.status || 0]} · {p.period} {p.instruction}
        </p>
      )}
      <Generated
        t={t}
        title={t("Notatka", "Note", "Nota", "Notiz", "Notă")}
        text={note}
      />
    </>
  );
}
