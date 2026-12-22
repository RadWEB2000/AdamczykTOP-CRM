import { ChevronDown, Plus, X, ListChecks } from "lucide-react";
import { useState } from "react";
import { iso, type T } from "./model";

export type Check = {
  label: string;
  done: boolean;
  status?: string;
  date?: string;
  link?: string;
  comment?: string;
};

export function Checklist({
  checks,
  change,
  t,
}: {
  checks: Check[];
  change: (next: Check[]) => void;
  t: T;
}) {
  const [expanded, expand] = useState(-1);
  const done = checks.filter((i) => i.done).length;
  const states: Record<string, string> = {
    planned: t(
      "Zaplanowano",
      "Planned",
      "Planificado",
      "Geplant",
      "Planificat",
    ),
    active: t("W trakcie", "In progress", "En curso", "In Arbeit", "În lucru"),
    waiting: t("Oczekuje", "Waiting", "En espera", "Wartet", "În așteptare"),
    blocked: t("Problemy", "Blocked", "Bloqueado", "Blockiert", "Blocat"),
    impossible: t(
      "Brak możliwości wdrożenia",
      "Cannot implement",
      "No viable",
      "Nicht umsetzbar",
      "Imposibil",
    ),
    done: t("Wykonano", "Done", "Hecho", "Erledigt", "Finalizat"),
  };
  const add = t(
    "Dodaj punkt",
    "Add item",
    "Añadir paso",
    "Punkt hinzufügen",
    "Adaugă pas",
  );
  function update(i: number, values: Partial<Check>) {
    change(checks.map((x, j) => (i === j ? { ...x, ...values } : x)));
  }
  function toggle(i: number, status: string) {
    update(i, {
      done: status === "done",
      status: status === "done" ? "planned" : status,
      date: status === "done" ? checks[i].date || iso() : checks[i].date,
    });
  }
  return (
    <section className="work-checks">
      <div className="row">
        <ListChecks size={17} />
        <strong>
          {t(
            "Lista kontrolna",
            "Checklist",
            "Lista de control",
            "Checkliste",
            "Listă de verificare",
          )}
        </strong>
        <em>
          {done}/{checks.length}
        </em>
      </div>
      {!!checks.length && <progress max={checks.length} value={done} />}
      {checks.map((item, i) => {
        const state = item.done ? "done" : item.status || "planned";
        return (
          <div key={i}>
            <div className="row check-line">
              <input
                type="checkbox"
                aria-label={item.label || add}
                checked={item.done}
                onChange={(e) =>
                  toggle(i, e.target.checked ? "done" : "planned")
                }
              />
              <textarea
                rows={1}
                className="grow"
                aria-label={add}
                required
                maxLength={240}
                placeholder={add}
                value={item.label}
                onChange={(e) => update(i, { label: e.target.value })}
              />
              <button
                type="button"
                aria-expanded={expanded === i}
                onClick={() => expand(expanded === i ? -1 : i)}
              >
                {states[state]}
                <ChevronDown size={14} />
              </button>
              <button
                type="button"
                aria-label={"× " + item.label}
                onClick={() => {
                  expand(-1);
                  change(checks.filter((_, idx) => idx !== i));
                }}
              >
                <X size={15} />
              </button>
            </div>
            <div
              hidden={expanded !== i}
              className="check-details"
              onInvalidCapture={() => expand(i)}
            >
              <div className="pair">
                <label>
                  Status
                  <select
                    value={state}
                    onChange={(e) => toggle(i, e.target.value)}
                  >
                    {Object.entries(states).map(([v, s]) => (
                      <option key={v} value={v}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {t("Data", "Date", "Fecha", "Datum", "Data")}
                  <input
                    type="date"
                    value={item.date || ""}
                    onChange={(e) => update(i, { date: e.target.value })}
                  />
                </label>
              </div>
              <label>
                Link
                <input
                  type="url"
                  pattern="https?://.+"
                  maxLength={2083}
                  value={item.link || ""}
                  onChange={(e) => update(i, { link: e.target.value })}
                />
              </label>
              <label>
                {t(
                  "Komentarz",
                  "Comment",
                  "Comentario",
                  "Kommentar",
                  "Comentariu",
                )}
                <textarea
                  rows={2}
                  maxLength={5000}
                  value={item.comment || ""}
                  onChange={(e) => update(i, { comment: e.target.value })}
                />
              </label>
            </div>
          </div>
        );
      })}
      <button
        type="button"
        className="link"
        disabled={checks.length >= 100}
        onClick={() => change([...checks, { label: "", done: false }])}
      >
        <Plus size={16} />
        {add}
      </button>
    </section>
  );
}
