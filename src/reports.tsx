import { useState, useEffect, useRef } from "react";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Pencil,
  Plus,
  FileChartColumn,
} from "lucide-react";
import {
  type Client,
  type T,
  type Lang,
  api,
  asDate,
  iso,
  fmt,
  message,
} from "./model";
import { Dialog } from "./Dialog";
import { Submit } from "./forms";
import "./reports.css";

type Sample = {
  clicks: number;
  impressions: number;
  sessions: number;
  events: number;
};
type Report = {
  month: string;
  url?: string;
  id?: number;
  revision?: number;
  sample?: Sample;
};
type Props = { t: T; lang: Lang; client: Client; readOnly: boolean };
const monthLabel = (month: string, lang: Lang) =>
  asDate(month + "-01").toLocaleDateString(lang, {
    month: "long",
    year: "numeric",
  });
const title = (t: T) =>
  t("Raport SEO", "SEO report", "Informe SEO", "SEO-Bericht", "Raport SEO");

function SampleReport({
  report,
  client,
  t,
  lang,
  page,
  go,
}: Pick<Props, "client" | "lang" | "t"> & {
  report: Report;
  page: number;
  go: (n: number) => void;
}) {
  const stats = report.sample!;
  const labels = [title(t), "Google Search Console", "Google Analytics 4"];
  const metrics: [string, number][] =
    page === 1
      ? [
          [
            t("Kliknięcia", "Clicks", "Clics", "Klicks", "Clicuri"),
            stats.clicks,
          ],
          [
            t(
              "Wyświetlenia",
              "Impressions",
              "Impresiones",
              "Impressionen",
              "Afișări",
            ),
            stats.impressions,
          ],
        ]
      : [
          [
            t("Sesje", "Sessions", "Sesiones", "Sitzungen", "Sesiuni"),
            stats.sessions,
          ],
          [
            t(
              "Kluczowe zdarzenia",
              "Key events",
              "Eventos clave",
              "Schlüsselereignisse",
              "Evenimente cheie",
            ),
            stats.events,
          ],
        ];
  return (
    <div className="sample-report">
      <div className="sample-sheet" aria-live="polite">
        <span className="sample-tag">DEMO</span>
        <strong>{labels[page]}</strong>
        {page === 0 ? (
          <strong>{client.domain}</strong>
        ) : (
          <dl>
            {metrics.map(([label, n]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{fmt(n, lang)}</dd>
              </div>
            ))}
          </dl>
        )}
        <span>{monthLabel(report.month, lang)}</span>
      </div>
      <div className="sample-nav">
        <button
          disabled={page === 0}
          onClick={() => go(page - 1)}
          aria-label={t(
            "Poprzednia strona",
            "Previous page",
            "Página anterior",
            "Vorherige Seite",
            "Pagina anterioară",
          )}
        >
          <ChevronLeft size={17} />
        </button>
        <span>{page + 1} / 3</span>
        <button
          disabled={page === 2}
          onClick={() => go(page + 1)}
          aria-label={t(
            "Następna strona",
            "Next page",
            "Página siguiente",
            "Nächste Seite",
            "Pagina următoare",
          )}
        >
          <ChevronRight size={17} />
        </button>
        <b>Adamczyk.TOP</b>
      </div>
    </div>
  );
}

export function Reports({ client, t, lang, readOnly }: Props) {
  const path = "projects/" + client.id + "/reports";
  const frame = useRef<HTMLIFrameElement>(null);
  const [rows, setRows] = useState<Report[]>(),
    [page, go] = useState(0),
    [selected, select] = useState(""),
    [modal, show] = useState<"add" | "edit" | "preview">(),
    [error, fail] = useState(""),
    [formError, warn] = useState(""),
    [busy, wait] = useState(false),
    [version, reload] = useState(0);
  const report = rows?.find((r) => r.month === selected) || rows?.[0];
  const edit = modal === "edit" ? report : undefined;
  const previous = new Date();
  previous.setDate(0);
  const addLabel = t(
    "Dodaj raport",
    "Add report",
    "Añadir informe",
    "Bericht hinzufügen",
    "Adaugă raport",
  );
  const editLabel = t(
    "Edytuj raport",
    "Edit report",
    "Editar informe",
    "Bericht bearbeiten",
    "Editează raportul",
  );
  const expand = t(
    "Powiększ raport",
    "Expand report",
    "Ampliar informe",
    "Bericht vergrößern",
    "Mărește raportul",
  );
  const open = t(
    "Otwórz w nowej karcie",
    "Open in new tab",
    "Abrir en otra pestaña",
    "In neuem Tab öffnen",
    "Deschide în filă nouă",
  );
  const month = t(
    "Miesiąc raportu",
    "Report month",
    "Mes del informe",
    "Berichtsmonat",
    "Luna raportului",
  );
  useEffect(() => {
    let current = true;
    fail("");
    api<Report[]>(path)
      .then((data) => {
        if (current) setRows(data);
      })
      .catch((e) => {
        if (current) fail(message(t, e));
      });
    return () => {
      current = false;
    };
  }, [path, version]);
  function close() {
    if (!busy) {
      show(undefined);
      warn("");
    }
  }
  async function save(data?: { month: string; url: string }) {
    if (busy) return;
    warn("");
    wait(true);
    try {
      if (!data && edit)
        await api(
          path + "/" + edit.id + "?revision=" + edit.revision,
          undefined,
          "DELETE",
        );
      else if (data)
        await api(
          path + (edit ? "/" + edit.id : ""),
          { ...data, revision: edit?.revision },
          edit ? "PUT" : "POST",
        );
      go(0);
      select(data?.month || "");
      show(undefined);
      reload((v) => v + 1);
    } catch (e) {
      warn(
        (e as Error).message === "409"
          ? t(
              "Sprawdź, czy raport za ten miesiąc już istnieje, lub odśwież widok.",
              "Check for an existing report for this month or refresh.",
              "Comprueba si ya existe un informe para este mes o actualiza.",
              "Prüfe den Monat auf vorhandene Berichte oder lade neu.",
              "Verifică dacă există deja un raport pentru această lună sau reîncarcă.",
            )
          : message(t, e),
      );
    } finally {
      wait(false);
    }
  }
  const viewer =
    report &&
    (report.sample ? (
      <SampleReport
        key={report.month}
        {...{ report, client, t, lang, page, go }}
      />
    ) : (
      <iframe
        ref={modal === "preview" ? undefined : frame}
        key={report.url}
        sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-downloads allow-storage-access-by-user-activation"
        title={title(t) + " · " + monthLabel(report.month, lang)}
        src={report.url}
        allowFullScreen
        referrerPolicy="no-referrer"
      />
    ));
  return (
    <section className="card seo-report">
      <div className="split">
        <h2>{title(t)}</h2>
        <div className="row">
          {!readOnly && report?.id && (
            <button
              className="circle"
              aria-label={editLabel}
              title={editLabel}
              onClick={() => show("edit")}
            >
              <Pencil size={14} />
            </button>
          )}
          {!readOnly && (
            <button
              className="circle"
              aria-label={addLabel}
              title={addLabel}
              onClick={() => show("add")}
            >
              <Plus size={17} />
            </button>
          )}
          {report && (
            <button
              className="circle"
              aria-label={expand}
              title={expand}
              onClick={() => {
                if (frame.current && document.fullscreenEnabled)
                  frame.current
                    .requestFullscreen()
                    .catch(() => show("preview"));
                else show("preview");
              }}
            >
              <Maximize2 size={14} />
            </button>
          )}
        </div>
      </div>
      {error ? (
        <div role="alert" className="error">
          {error}
        </div>
      ) : report ? (
        <>
          <div className="row report-period">
            <select
              aria-label={month}
              value={report.month}
              onChange={(e) => {
                go(0);
                select(e.target.value);
              }}
            >
              {rows?.map((r) => (
                <option key={r.month} value={r.month}>
                  {monthLabel(r.month, lang)}
                </option>
              ))}
            </select>
            {report.url && (
              <a
                className="circle"
                href={report.url.replace("/embed/reporting/", "/reporting/")}
                title={open}
                aria-label={open}
                target="_blank"
                rel="noopener noreferrer"
              >
                <ArrowUpRight size={17} />
              </a>
            )}
          </div>
          <div className="report-view">{viewer}</div>
        </>
      ) : rows ? (
        <div className="report-empty">
          <FileChartColumn size={30} />
          {t(
            "Brak raportów SEO",
            "No SEO reports",
            "Sin informes SEO",
            "Keine SEO-Berichte",
            "Nu există rapoarte SEO",
          )}
          {!readOnly && (
            <button className="btn" onClick={() => show("add")}>
              {addLabel}
            </button>
          )}
        </div>
      ) : (
        <div className="loading" />
      )}
      {modal && (
        <Dialog close={close}>
          {modal === "preview" && report ? (
            <>
              <h2>
                {title(t)} · {monthLabel(report.month, lang)}
              </h2>
              <div className="report-view report-expanded">{viewer}</div>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                save({
                  month: String(f.get("month")),
                  url: String(f.get("url")).trim(),
                });
              }}
            >
              <h2>
                {edit ? editLabel : addLabel} · {client.domain}
              </h2>
              <label>
                {month}
                <input
                  name="month"
                  type="month"
                  required
                  defaultValue={edit?.month || iso(previous).slice(0, 7)}
                />
              </label>
              <label>
                {t(
                  "Link do osadzenia",
                  "Embed URL",
                  "URL de inserción",
                  "Einbettungslink",
                  "Link de încorporare",
                )}{" "}
                · Google Data Studio
                <input
                  required
                  name="url"
                  type="url"
                  maxLength={8192}
                  placeholder="https://lookerstudio.google.com/embed/reporting/…"
                  defaultValue={edit?.url}
                />
              </label>
              <p>
                {t(
                  "Włącz osadzanie raportu w Google i skopiuj link do osadzenia. Po zapisie raport będzie widoczny dla klienta. Sprawdź jego uprawnienia w Google.",
                  "Enable embedding in Google and copy the embed URL. Saving shows the report to the client. Check their Google permissions.",
                  "Activa la inserción en Google y copia la URL. El cliente verá el informe al guardar. Revisa sus permisos de Google.",
                  "Aktiviere die Einbettung in Google und kopiere den Link. Nach dem Speichern ist der Bericht für den Kunden sichtbar. Prüfe die Google-Berechtigungen.",
                  "Activează încorporarea în Google și copiază linkul. După salvare raportul va fi vizibil clientului. Verifică permisiunile Google.",
                )}
              </p>
              {formError && (
                <div role="alert" className="error">
                  {formError}
                </div>
              )}
              <Submit
                t={t}
                busy={busy}
                remove={edit ? () => save() : undefined}
              />
            </form>
          )}
        </Dialog>
      )}
    </section>
  );
}
