export type User = {
  email: string;
  name: string;
  role: "staff" | "admin" | "client";
  position?: Position | null;
  client: number | null;
  domains?: number[];
};
export type Client = {
  id: number;
  name: string;
  domain: string;
  company: string;
  contact: string;
  email: string;
  lang: string;
  gsc: string;
  ga: string;
  manager?: string | null;
  specialist?: string | null;
  cms?: string;
  technologies?: string;
  billing?: Billing;
};
export type Billing = "" | "ok" | "late" | "paused" | "collection";
export type Task = {
  id: number;
  client: number;
  title: string;
  body: string;
  status: number;
  due: string;
  owner: string;
  category: "start" | "cycle" | "ongoing" | "extra";
  planRevision: number;
  doneChecks: number;
  totalChecks: number;
};
export type Doc = {
  id: number;
  title: string;
  body: string;
  folder: string;
  kind: "doc" | "template";
};
export type Decision = {
  approved: boolean;
  author: string;
  created: number;
  note: string;
};
export type Comment = {
  mine?: boolean;
  id: number;
  client: number;
  body: string;
  author: string;
  created: number;
};
export type Workspace = {
  companies: string[];
  users: (User & { companies: string[] })[];
  clients: Client[];
  tasks: Task[];
  pages: Doc[];
};
export type Session = {
  user: User | null;
  companies: string[];
  demo: boolean;
  googleId: string;
};
export type Stat = {
  clicks: number;
  impressions: number;
  weighted: number;
  sessions: number;
  events: number;
};
export type Report = {
  sources: { gsc: boolean; ga: boolean };
  series: (Stat & { day: string })[];
  totals: (Stat & { client: number })[];
  start: string;
};
export type T = (
  pl: string,
  en: string,
  es: string,
  de: string,
  ro: string,
) => string;
export const languages = {
  pl: "Polski",
  en: "English",
  es: "Español",
  de: "Deutsch",
  ro: "Română",
};
export type Lang = keyof typeof languages;
export const translate =
  (lang: Lang): T =>
  (pl, en, es, de, ro) =>
    ({ pl, en, es, de, ro })[lang];
export const iso = (date = new Date()) =>
  new Date(+date - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
export const asDate = (date: string) => new Date(date + "T12:00:00");
export function shift(date: string, n: number) {
  const d = asDate(date);
  d.setDate(d.getDate() + n);
  return iso(d);
}
export const fmt = (n: number, lang: Lang, precision = 0) =>
  n.toLocaleString(lang, {
    maximumFractionDigits: precision,
    minimumFractionDigits: precision,
  });
export const dayLabel = (date: string, lang: Lang) =>
  asDate(date).toLocaleDateString(lang, { day: "numeric", month: "short" });
export const monthLabel = (month: string, lang: Lang) =>
  asDate(month + "-01").toLocaleDateString(lang, {
    month: "long",
    year: "numeric",
  });
export const billingTitle = (t: T) =>
  t("Płatności", "Payments", "Pagos", "Zahlungen", "Plăți");
export const billingLabels = (t: T): Record<Billing, string> => ({
  "": t("Nie ustawiono", "Not set", "Sin definir", "Nicht gesetzt", "Nesetat"),
  ok: t("Wypłacalny", "Solvent", "Solvente", "Zahlungsfähig", "Solvabil"),
  late: t("Zaległości", "Overdue", "Con atrasos", "Im Rückstand", "Restanțe"),
  paused: t("Wstrzymany", "On hold", "En pausa", "Pausiert", "Suspendat"),
  collection: t("Windykacja", "Collections", "Cobro", "Inkasso", "Recuperare"),
});
export const taskCategories = (t: T) => ({
  ongoing: t("Bieżące", "Ongoing", "En curso", "Laufend", "Curente"),
  start: t("Startowe", "Onboarding", "Iniciales", "Zum Start", "Inițiale"),
  cycle: t(
    "Pakiet miesięczny",
    "Monthly package",
    "Paquete mensual",
    "Monatspaket",
    "Pachet lunar",
  ),
  extra: t("Dodatkowe", "Extra", "Adicionales", "Zusätzlich", "Suplimentare"),
});
// Status IDs already stored on tasks are independent of their visual order.
export const taskOrder = [0, 4, 1, 2, 5, 3, 6] as const;
export const completedStatus = 3;
export const isDone = (id: number) => id === completedStatus || id === 6;
export const statusLabels = (t: T) => [
  t("Zaplanowane", "Planned", "Planificadas", "Geplant", "Planificate"),
  t("W trakcie", "In progress", "En curso", "In Arbeit", "În lucru"),
  t("Do akceptacji", "In review", "En revisión", "In Prüfung", "În revizuire"),
  t("Zrealizowane", "Completed", "Realizadas", "Erledigt", "Finalizate"),
  t("Do zlecenia", "To assign", "Por asignar", "Zu vergeben", "De atribuit"),
  t(
    "Do poprawy",
    "Needs changes",
    "Por corregir",
    "Nachbessern",
    "De corectat",
  ),
  t("Zamknięte", "Closed", "Cerradas", "Geschlossen", "Închise"),
];
export const colors = [
  "#8b92a1",
  "#405de9",
  "#ffb514",
  "#009456",
  "#00caca",
  "#ed3b43",
  "#29a16d",
];
export async function api<R = void>(
  path: string,
  body?: unknown,
  method = body ? "POST" : "GET",
): Promise<R> {
  const r = await fetch("/api/" + path, {
    method,
    headers: { "X-CRM": "1", "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw Error(String(r.status));
  return r.json();
}
export function message(t: T, err: unknown) {
  switch ((err as Error).message) {
    case "403":
      return t(
        "Brak dostępu do tego konta lub operacji.",
        "Access denied.",
        "Acceso denegado.",
        "Zugriff verweigert.",
        "Acces refuzat.",
      );
    case "409":
      return t(
        "Konflikt danych. Sprawdź adres i odśwież widok.",
        "Conflict. Check the address and refresh.",
        "Conflicto. Comprueba los datos.",
        "Konflikt. Eingaben prüfen.",
        "Conflict. Verifică datele.",
      );
    case "422":
      return t(
        "Sprawdź dane formularza.",
        "Check form data.",
        "Revisa los datos.",
        "Eingaben prüfen.",
        "Verifică datele.",
      );
    case "502":
      return t(
        "Błąd Google. Sprawdź uprawnienia i identyfikatory.",
        "Check Google permissions and IDs.",
        "Revisa los permisos e ID de Google.",
        "Google-Rechte und IDs prüfen.",
        "Verifică permisiunile și ID-urile Google.",
      );
    default:
      return t(
        "Wystąpił błąd. Spróbuj ponownie.",
        "Something went wrong. Retry.",
        "Error. Inténtalo de nuevo.",
        "Fehler. Erneut versuchen.",
        "Eroare. Încearcă din nou.",
      );
  }
}
export const positionNames = (t: T) => ({
  ceo: "CEO",
  seo: t(
    "Specjalista SEO",
    "SEO specialist",
    "Especialista SEO",
    "SEO-Spezialist",
    "Specialist SEO",
  ),
  account_manager: t(
    "Opiekun klienta",
    "Account manager",
    "Gestor de cuentas",
    "Kundenbetreuer",
    "Responsabil client",
  ),
  copywriter: "Copywriter",
});
export type Position = keyof ReturnType<typeof positionNames>;
export const positionLabel = (t: T) =>
  t(
    "Rola w zespole",
    "Team role",
    "Rol en el equipo",
    "Teamrolle",
    "Rol în echipă",
  );
export const noPosition = (t: T) =>
  t(
    "Nie przypisano",
    "Unassigned",
    "Sin asignar",
    "Nicht zugewiesen",
    "Nealocat",
  );
export function teamMemberName(t: T, user: User) {
  return user.position
    ? user.name + " · " + positionNames(t)[user.position]
    : user.name;
}

export function roleName(t: T, r: string) {
  return r === "admin"
    ? "Administrator"
    : r === "staff"
      ? t("Pracownik", "Employee", "Empleado", "Mitarbeiter", "Angajat")
      : t("Klient", "Client", "Cliente", "Kunde", "Client");
}
