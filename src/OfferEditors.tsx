import { useState } from "react";
import { ArrowDown, ArrowUp, Check, Copy, Plus, Trash2 } from "lucide-react";
import { Dialog } from "./Dialog";
import {
  emailTemplate,
  extraSections,
  startingSections,
  type OfferContent,
  type Proposal,
  type Section,
} from "./offerContent";
import type { T } from "./model";

export function Sections({
  sections,
  change,
  t,
}: {
  sections: Section[];
  change: (sections: Section[]) => void;
  t: T;
}) {
  const title = t(
    "Treść oferty",
    "Proposal content",
    "Contenido",
    "Angebotstext",
    "Conținutul ofertei",
  );
  const templates = [...startingSections(t), ...extraSections(t)].filter(
    (template) => !sections.some((s) => s.heading === template.heading),
  );
  const insert = t(
    "Dodaj gotową sekcję",
    "Insert section template",
    "Insertar sección",
    "Vorlage einfügen",
    "Inserează o secțiune",
  );
  function move(i: number, step: number) {
    const next = sections.slice();
    next.splice(i + step, 0, ...next.splice(i, 1));
    change(next);
  }
  function edit(i: number, data: Partial<Section>) {
    change(sections.map((s, j) => (i === j ? { ...s, ...data } : s)));
  }
  return (
    <details className="card offer-sections">
      <summary>
        {title} <span>{sections.length}</span>
      </summary>
      {sections.map((s, i) => (
        <div className="offer-block" key={i}>
          <div className="row">
            <input
              aria-label={
                t("Nagłówek", "Heading", "Encabezado", "Überschrift", "Titlu") +
                " " +
                (i + 1)
              }
              placeholder={t(
                "Nagłówek",
                "Heading",
                "Encabezado",
                "Überschrift",
                "Titlu",
              )}
              maxLength={120}
              value={s.heading}
              onChange={(e) => edit(i, { heading: e.target.value })}
            />
            <button
              type="button"
              disabled={!i}
              aria-label={
                t("W górę", "Move up", "Subir", "Nach oben", "Sus") +
                " " +
                (i + 1)
              }
              onClick={() => move(i, -1)}
            >
              <ArrowUp size={16} />
            </button>
            <button
              type="button"
              disabled={i === sections.length - 1}
              aria-label={
                t("W dół", "Move down", "Bajar", "Nach unten", "Jos") +
                " " +
                (i + 1)
              }
              onClick={() => move(i, 1)}
            >
              <ArrowDown size={16} />
            </button>
            <button
              type="button"
              className="danger"
              aria-label={
                t(
                  "Usuń sekcję",
                  "Remove section",
                  "Eliminar sección",
                  "Abschnitt löschen",
                  "Șterge secțiunea",
                ) +
                " " +
                (i + 1)
              }
              onClick={() => change(sections.filter((_, j) => i !== j))}
            >
              <Trash2 size={16} />
            </button>
          </div>
          <textarea
            aria-label={title + " " + (i + 1)}
            rows={4}
            maxLength={6000}
            value={s.body}
            onChange={(e) => edit(i, { body: e.target.value })}
          />
        </div>
      ))}
      {!!templates.length && (
        <select
          className="offer-templates"
          aria-label={insert}
          value=""
          disabled={sections.length >= 20}
          onChange={(e) =>
            change([...sections, templates[Number(e.target.value)]])
          }
        >
          <option value="" disabled>
            {insert}
          </option>
          {templates.map((template, i) => (
            <option key={template.heading} value={i}>
              {template.heading}
            </option>
          ))}
        </select>
      )}
      <div className="split">
        <button
          type="button"
          className="link"
          disabled={sections.length >= 20}
          onClick={() => change([...sections, { heading: "", body: "" }])}
        >
          <Plus size={16} />
          {t(
            "Dodaj sekcję",
            "Add section",
            "Añadir sección",
            "Abschnitt hinzufügen",
            "Adaugă secțiune",
          )}
        </button>
        {!sections.length && (
          <button
            type="button"
            className="link"
            onClick={() => change(startingSections(t))}
          >
            {t(
              "Wstaw wzór SEO",
              "Insert SEO template",
              "Insertar plantilla SEO",
              "SEO-Vorlage einfügen",
              "Inserează model SEO",
            )}
          </button>
        )}
      </div>
    </details>
  );
}

export function OfferEmail({
  proposal,
  content,
  update,
  close,
  t,
}: {
  proposal: Proposal;
  content: OfferContent;
  update: (data: Partial<OfferContent>) => void;
  close: () => void;
  t: T;
}) {
  const auto = emailTemplate(proposal, t);
  const subject = content.subject ?? auto.subject;
  const email = content.email ?? auto.email;
  const [copied, setCopied] = useState("");
  const [error, setError] = useState(false);
  const custom = content.email !== undefined || content.subject !== undefined;
  function change(data: Partial<OfferContent>) {
    setCopied("");
    setError(false);
    update(data);
  }
  function copyButton(field: string, value: string, label: string) {
    return (
      <button
        type="button"
        className="btn"
        disabled={!value.trim()}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setError(false);
            setCopied(field);
          } catch {
            setError(true);
            setCopied("");
          }
        }}
      >
        {copied === field ? <Check size={15} /> : <Copy size={15} />}
        {copied === field
          ? t("Skopiowano", "Copied", "Copiado", "Kopiert", "Copiat")
          : label}
      </button>
    );
  }
  return (
    <Dialog close={close}>
      <h2>
        {t(
          "Wzór maila",
          "Email template",
          "Plantilla de correo",
          "E-Mail-Vorlage",
          "Model de e-mail",
        )}
      </h2>
      <label>
        {t("Temat", "Subject", "Asunto", "Betreff", "Subiect")}
        <input
          value={subject}
          maxLength={600}
          onChange={(e) => change({ subject: e.target.value })}
        />
      </label>
      <label>
        {t("Treść wiadomości", "Message", "Mensaje", "Nachricht", "Mesaj")}
        <textarea
          rows={12}
          value={email}
          maxLength={8000}
          onChange={(e) => change({ email: e.target.value })}
        />
      </label>
      <div className="row offer-copy">
        {copyButton(
          "subject",
          subject,
          t(
            "Kopiuj temat",
            "Copy subject",
            "Copiar asunto",
            "Betreff kopieren",
            "Copiază subiectul",
          ),
        )}
        {copyButton(
          "email",
          email,
          t(
            "Kopiuj treść",
            "Copy message",
            "Copiar mensaje",
            "Text kopieren",
            "Copiază mesajul",
          ),
        )}
      </div>
      {error && (
        <small role="alert">
          {t(
            "Brak dostępu do schowka. Zaznacz i skopiuj tekst ręcznie.",
            "Clipboard unavailable. Select and copy the text manually.",
            "Selecciona y copia el texto manualmente.",
            "Text bitte manuell kopieren.",
            "Copiază textul manual.",
          )}
        </small>
      )}
      {custom && (
        <>
          <small>
            {t(
              "Zmienione pola nie aktualizują się automatycznie. Sprawdź odbiorcę, kwoty i datę.",
              "Edited fields stop updating automatically. Check the recipient, amounts and date.",
              "Revisa destinatario, importes y fecha. Los campos editados no se actualizan.",
              "Geänderte Felder bleiben fest. Empfänger, Preise und Datum prüfen.",
              "Verifică destinatarul, prețurile și data. Câmpurile editate nu se actualizează.",
            )}
          </small>
          <button
            className="link"
            onClick={() => change({ subject: undefined, email: undefined })}
          >
            {t(
              "Przywróć wzór z oferty",
              "Restore from proposal",
              "Restaurar desde la oferta",
              "Aus Angebot wiederherstellen",
              "Restabilește din ofertă",
            )}
          </button>
        </>
      )}
      <small>
        {t(
          "Zapisz ofertę, aby zachować zmiany. Przed wysłaniem dołącz pobrany PDF.",
          "Save the proposal to keep changes. Attach the PDF before sending.",
          "Guarda la oferta y adjunta el PDF antes de enviar.",
          "Angebot speichern und PDF vor dem Versand anhängen.",
          "Salvează oferta și atașează PDF-ul înainte de trimitere.",
        )}
      </small>
      <button className="btn primary" onClick={close}>
        {t(
          "Wróć do oferty",
          "Back to proposal",
          "Volver a la oferta",
          "Zurück zum Angebot",
          "Înapoi la ofertă",
        )}
      </button>
    </Dialog>
  );
}
