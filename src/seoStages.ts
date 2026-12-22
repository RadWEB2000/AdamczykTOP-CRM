import type { T } from "./model";

// IDs are persistent API values. Display order is independent of the IDs.
export type Stage = { id: number; name: string; color: number };

const review = (t: T) =>
  t("Do akceptacji", "In review", "En revisión", "In Prüfung", "În revizuire");
const published = (t: T) =>
  t("Opublikowane", "Published", "Publicado", "Veröffentlicht", "Publicat");
const rejected = (t: T) =>
  t("Odrzucone", "Rejected", "Rechazado", "Abgelehnt", "Respins");

export const contentStages = (t: T): Stage[] => [
  {
    id: 0,
    name: t("Zaplanowane", "Planned", "Planificado", "Geplant", "Planificat"),
    color: 0,
  },
  {
    id: 1,
    name: t(
      "W pisaniu",
      "Writing",
      "En redacción",
      "In Arbeit",
      "În redactare",
    ),
    color: 1,
  },
  {
    id: 2,
    name: t("Napisane", "Written", "Redactado", "Geschrieben", "Redactat"),
    color: 2,
  },
  { id: 3, name: review(t), color: 3 },
  {
    id: 11,
    name: t(
      "Do poprawy",
      "Needs changes",
      "Por corregir",
      "Zu korrigieren",
      "De corectat",
    ),
    color: 5,
  },
  { id: 4, name: published(t), color: 4 },
  { id: 9, name: rejected(t), color: 5 },
];

export const linkStages = (t: T): Stage[] => [
  {
    id: 0,
    name: t("Planowane", "Planned", "Planificados", "Geplant", "Planificate"),
    color: 0,
  },
  {
    id: 1,
    name: t("W realizacji", "In progress", "En curso", "In Arbeit", "În lucru"),
    color: 1,
  },
  { id: 5, name: review(t), color: 3 },
  {
    id: 8,
    name: t(
      "Do publikacji",
      "Awaiting publication",
      "Por publicar",
      "Zur Veröffentlichung",
      "De publicat",
    ),
    color: 2,
  },
  { id: 2, name: published(t), color: 4 },
  { id: 9, name: rejected(t), color: 5 },
  {
    id: 3,
    name: t("Utracone", "Lost", "Perdidos", "Verloren", "Pierdute"),
    color: 5,
  },
];
