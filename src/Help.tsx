import { ArrowRight } from "lucide-react";
import type { T } from "./model";
import "./sidebar.css";

const mac = /Mac|iPhone|iPad/.test(navigator.platform);

// Physical keys, so Option on macOS and national layouts do not matter.
export const pageKeys: Record<string, string> = {
  Digit1: "home",
  Digit2: "clients",
  Digit3: "board",
  Digit4: "calendar",
  Digit5: "content",
  Digit6: "backlinks",
  Digit7: "tools",
  Digit8: "offers",
  Digit9: "template",
  Digit0: "doc",
  KeyP: "employees",
  KeyA: "access",
};
const pageKey = (page: string) =>
  Object.keys(pageKeys)
    .find((code) => pageKeys[code] === page)
    ?.replace(/Digit|Key/, "");

export const pageShortcut = (page: string) => {
  const key = pageKey(page);
  return key && (mac ? "⌥" : "Alt ") + key;
};
export type CreateKind = "task" | "meeting" | "event";
export const createKeys: Record<string, CreateKind> = {
  KeyN: "task",
  KeyS: "meeting",
  KeyW: "event",
};
export const createShortcut = (kind: CreateKind) =>
  (mac ? "⌥" : "Alt ") +
  Object.keys(createKeys)
    .find((code) => createKeys[code] === kind)!
    .slice(3);
export const searchShortcut = mac ? "⌘K" : "Ctrl K";

export const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || !!target.closest("input,textarea,select"));

export const helpTitle = (t: T) =>
  t("Pomoc", "Help", "Ayuda", "Hilfe", "Ajutor");

export function Help({
  t,
  pages,
  openLibrary,
}: {
  t: T;
  pages: (readonly [string, string])[];
  openLibrary: () => void;
}) {
  const shortcuts = [
    [t("Szukaj", "Search", "Buscar", "Suchen", "Caută"), "Ctrl K", "⌘ K"],
    [
      t(
        "Nowe zadanie",
        "New task",
        "Nueva tarea",
        "Neue Aufgabe",
        "Sarcină nouă",
      ),
      "Alt N",
      "⌥ N",
    ],
    [
      t(
        "Nowe spotkanie",
        "New meeting",
        "Nueva reunión",
        "Neue Besprechung",
        "Întâlnire nouă",
      ),
      "Alt S",
      "⌥ S",
    ],
    [
      t(
        "Nowe wydarzenie",
        "New event",
        "Nuevo evento",
        "Neuer Termin",
        "Eveniment nou",
      ),
      "Alt W",
      "⌥ W",
    ],
    [
      t(
        "Zwiń lub rozwiń menu",
        "Collapse or expand the menu",
        "Contraer o expandir el menú",
        "Menü ein- oder ausklappen",
        "Restrânge sau extinde meniul",
      ),
      "Alt B",
      "⌥ B",
    ],
    [helpTitle(t), "?", "?"],
    ...pages.map(([page, name]) => [
      name,
      "Alt " + pageKey(page),
      "⌥ " + pageKey(page),
    ]),
  ];
  const tips = [
    t(
      "Firma wybrana w górnym pasku ogranicza klientów, zadania i wyniki do tej firmy.",
      "The company selected in the top bar limits clients, tasks and results to that company.",
      "La empresa elegida en la barra superior limita clientes, tareas y resultados.",
      "Die oben gewählte Firma begrenzt Kunden, Aufgaben und Ergebnisse.",
      "Compania aleasă în bara de sus limitează clienții, sarcinile și rezultatele.",
    ),
    t(
      "Status płatności, specjalistę i opiekuna zmienisz w edycji klienta (ikona ołówka).",
      "Change the payment status, specialist and account manager when editing a client (pencil icon).",
      "El estado de pago, el especialista y el gestor se cambian al editar el cliente (icono del lápiz).",
      "Zahlungsstatus, Spezialist und Kundenbetreuer änderst du beim Bearbeiten des Kunden (Stiftsymbol).",
      "Starea plăților, specialistul și responsabilul se schimbă la editarea clientului (pictograma creion).",
    ),
    t(
      "W wyszukiwarce Enter otwiera pierwszy wynik.",
      "In search, Enter opens the first result.",
      "En la búsqueda, Intro abre el primer resultado.",
      "In der Suche öffnet Enter das erste Ergebnis.",
      "În căutare, Enter deschide primul rezultat.",
    ),
  ];
  return (
    <div className="help">
      <h2>{helpTitle(t)}</h2>
      <ul>
        {tips.map((tip) => (
          <li key={tip}>{tip}</li>
        ))}
      </ul>
      <button className="link" onClick={openLibrary}>
        {t(
          "Otwórz bazę wiedzy",
          "Open the knowledge base",
          "Abrir la base de conocimiento",
          "Wissensdatenbank öffnen",
          "Deschide baza de cunoștințe",
        )}
        <ArrowRight size={16} />
      </button>
      <table>
        <thead>
          <tr>
            <th>
              {t(
                "Skróty klawiszowe",
                "Keyboard shortcuts",
                "Atajos de teclado",
                "Tastenkürzel",
                "Comenzi rapide",
              )}
            </th>
            <th>Windows</th>
            <th>macOS</th>
          </tr>
        </thead>
        <tbody>
          {shortcuts.map(([name, windows, apple]) => (
            <tr key={name}>
              <td>{name}</td>
              <td>
                <kbd>{windows}</kbd>
              </td>
              <td>
                <kbd>{apple}</kbd>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
