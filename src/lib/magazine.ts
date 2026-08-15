// Lógica pura y compartida de la revista quincenal.
// Sin dependencias de servidor: se puede importar desde el cliente.

export type EditionRange = { start: string; end: string };

const MONTHS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

function toUTC(value: Date | string): Date {
  if (value instanceof Date) {
    return new Date(Date.UTC(value.getFullYear(), value.getMonth(), value.getDate()));
  }
  const [y, m, d] = value.slice(0, 10).split("-").map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

export function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/**
 * Rango de notas que corresponde a una edición según su fecha de publicación.
 * - Edición del día 1  → 16 al último día del mes ANTERIOR (28/29/30/31 automático).
 * - Edición del día 16 → 1 al 15 del mes EN CURSO.
 * Cualquier fecha con día < 16 se trata como edición del día 1; día >= 16 como edición del 16.
 */
export function getEditionDateRange(publishDate: Date | string): EditionRange {
  const d = toUTC(publishDate);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  const day = d.getUTCDate();

  if (day >= 16) {
    return {
      start: isoDate(new Date(Date.UTC(y, m, 1))),
      end: isoDate(new Date(Date.UTC(y, m, 15))),
    };
  }
  // Día 0 del mes actual = último día del mes anterior (maneja bisiestos).
  const lastDayPrev = new Date(Date.UTC(y, m, 0));
  return {
    start: isoDate(new Date(Date.UTC(lastDayPrev.getUTCFullYear(), lastDayPrev.getUTCMonth(), 16))),
    end: isoDate(lastDayPrev),
  };
}

/** Fecha de publicación de la edición vigente (1 o 16 del mes). */
export function currentEditionPublishDate(today: Date | string = new Date()): string {
  const d = toUTC(today);
  const day = d.getUTCDate();
  return isoDate(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), day >= 16 ? 16 : 1)));
}

/** Fecha de publicación de la siguiente edición. */
export function nextEditionPublishDate(today: Date | string = new Date()): string {
  const d = toUTC(today);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  if (d.getUTCDate() >= 16) return isoDate(new Date(Date.UTC(y, m + 1, 1)));
  return isoDate(new Date(Date.UTC(y, m, 16)));
}

/** Slug permanente y compartible de la edición. */
export function editionSlug(publishDate: string): string {
  return `edicion-${publishDate.slice(0, 10)}`;
}

/** Etiqueta editorial del rango: "16 – 30 de junio de 2026". */
export function formatRangeLabel(start: string, end: string): string {
  const a = toUTC(start);
  const b = toUTC(end);
  const sameMonth = a.getUTCMonth() === b.getUTCMonth() && a.getUTCFullYear() === b.getUTCFullYear();
  if (sameMonth) {
    return `${a.getUTCDate()} – ${b.getUTCDate()} de ${MONTHS[b.getUTCMonth()]} de ${b.getUTCFullYear()}`;
  }
  return `${a.getUTCDate()} de ${MONTHS[a.getUTCMonth()]} – ${b.getUTCDate()} de ${MONTHS[b.getUTCMonth()]} de ${b.getUTCFullYear()}`;
}

export function formatPublishDate(publishDate: string): string {
  const d = toUTC(publishDate);
  return `${d.getUTCDate()} de ${MONTHS[d.getUTCMonth()]} de ${d.getUTCFullYear()}`;
}

/** Título por defecto sugerido para una edición. */
export function defaultEditionTitle(publishDate: string): string {
  const d = toUTC(publishDate);
  return `Edición ${d.getUTCDate() >= 16 ? "II" : "I"} · ${MONTHS[d.getUTCMonth()][0].toUpperCase()}${MONTHS[d.getUTCMonth()].slice(1)} ${d.getUTCFullYear()}`;
}

export const MIN_ARTICLES_PER_EDITION = 5;

export type MagazineArticle = {
  slug: string;
  title: string;
  excerpt: string;
  /** Cuerpo completo de la nota en párrafos de texto plano. */
  body: string[];
  category: string;
  image: string | null;
  author: string;
  date: string;
  /** Nivel editorial asignado por el motor de jerarquía. */
  tier?: "principal" | "destacada" | "secundaria" | "breve";
};

export type MagazineEdition = {
  id: string;
  edition_number: number;
  slug: string;
  title: string;
  cover_theme: string | null;
  cover_image_url: string | null;
  cover_headline?: string | null;
  cover_article_slug?: string | null;
  range_start: string;
  range_end: string;
  publish_date: string;
  status: string;
  excluded_slugs: string[];
};
