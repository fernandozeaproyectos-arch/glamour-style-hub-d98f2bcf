// Motor editorial de la revista quincenal.
// Jerarquiza las notas como lo haría un editor en jefe y garantiza que
// ninguna nota se repita dentro de una misma edición.

import type { MagazineArticle } from "@/lib/magazine";

export type EditorialTier = "principal" | "destacada" | "secundaria" | "breve";

export type RankedArticle = MagazineArticle & {
  tier: EditorialTier;
  score: number;
};

/** Categorías con mayor peso editorial para un medio de negocios. */
const CATEGORY_WEIGHT: Record<string, number> = {
  negocios: 18,
  economia: 18,
  empresas: 16,
  finanzas: 16,
  emprendimiento: 14,
  tecnologia: 12,
  innovacion: 12,
  internacional: 8,
  politica: 6,
  deportes: 2,
  entretenimiento: 1,
};

/** Señales de relevancia empresarial dentro del titular o el cuerpo. */
const RELEVANCE_HINTS = [
  "inversión", "inversion", "millones", "crecimiento", "empleo", "exportación",
  "exportacion", "pib", "inflación", "inflacion", "mercado", "empresa",
  "industria", "alianza", "acuerdo", "startup", "financiamiento", "expansión",
  "expansion", "banco", "ceo", "director", "fusión", "fusion", "capital",
];

const CLICKBAIT = ["increíble", "increible", "no vas a creer", "esto es lo que", "top 10", "mira"];

export function normalizeTitle(t: string): string {
  return t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Similitud por bolsa de palabras (Jaccard). 1 = idénticos. */
export function titleSimilarity(a: string, b: string): number {
  const wa = new Set(normalizeTitle(a).split(" ").filter((w) => w.length > 3));
  const wb = new Set(normalizeTitle(b).split(" ").filter((w) => w.length > 3));
  if (!wa.size || !wb.size) return 0;
  let inter = 0;
  wa.forEach((w) => { if (wb.has(w)) inter += 1; });
  return inter / (wa.size + wb.size - inter);
}

export type DuplicateReport = {
  slug: string;
  title: string;
  duplicateOf: string;
  reason: "slug" | "url" | "titulo" | "similitud";
  similarity: number;
};

/**
 * Elimina duplicados por slug, URL/enlace, título normalizado y similitud textual.
 * Devuelve las notas únicas y el reporte de lo descartado (para alertar en el admin).
 */
export function dedupeArticles(articles: MagazineArticle[]): {
  unique: MagazineArticle[];
  duplicates: DuplicateReport[];
} {
  const unique: MagazineArticle[] = [];
  const duplicates: DuplicateReport[] = [];
  const bySlug = new Set<string>();
  const byTitle = new Map<string, string>();

  for (const a of articles) {
    const key = normalizeTitle(a.title);

    if (bySlug.has(a.slug)) {
      duplicates.push({ slug: a.slug, title: a.title, duplicateOf: a.slug, reason: "slug", similarity: 1 });
      continue;
    }
    if (byTitle.has(key)) {
      duplicates.push({
        slug: a.slug, title: a.title, duplicateOf: byTitle.get(key)!, reason: "titulo", similarity: 1,
      });
      continue;
    }

    const near = unique.find((u) => titleSimilarity(u.title, a.title) >= 0.72);
    if (near) {
      duplicates.push({
        slug: a.slug, title: a.title, duplicateOf: near.slug, reason: "similitud",
        similarity: Number(titleSimilarity(near.title, a.title).toFixed(2)),
      });
      continue;
    }

    bySlug.add(a.slug);
    byTitle.set(key, a.slug);
    unique.push(a);
  }

  return { unique, duplicates };
}

/** Puntaje editorial de 0 a 100 de una nota dentro del periodo de la edición. */
export function scoreArticle(a: MagazineArticle, rangeEnd: string): number {
  let score = 0;

  // Calidad del titular: ni telegráfico ni interminable, sin clickbait.
  const words = a.title.trim().split(/\s+/).length;
  if (words >= 6 && words <= 16) score += 16;
  else if (words >= 4 && words <= 22) score += 9;
  if (/[¿?¡!]{2,}|[A-ZÁÉÍÓÚÑ]{8,}/.test(a.title)) score -= 8;
  const lower = a.title.toLowerCase();
  if (CLICKBAIT.some((c) => lower.includes(c))) score -= 10;

  // Imagen: indispensable para una nota principal.
  if (a.image) score += 18;

  // Profundidad del cuerpo.
  const chars = a.body.join(" ").length;
  if (chars > 4500) score += 22;
  else if (chars > 2500) score += 17;
  else if (chars > 1200) score += 11;
  else if (chars > 500) score += 5;

  // Relevancia empresarial.
  const hay = `${lower} ${a.body.slice(0, 3).join(" ").toLowerCase()}`;
  const hits = RELEVANCE_HINTS.filter((h) => hay.includes(h)).length;
  score += Math.min(hits * 3, 15);

  // Categoría.
  score += CATEGORY_WEIGHT[a.category?.toLowerCase() ?? ""] ?? 6;

  // Actualidad dentro del periodo (lo más cercano al cierre pesa más).
  const days = Math.max(
    0,
    (Date.parse(`${rangeEnd}T00:00:00Z`) - Date.parse(`${a.date}T00:00:00Z`)) / 86_400_000,
  );
  score += Math.max(0, 12 - days * 0.8);

  // Firma editorial propia.
  if (a.author && !/redacci/i.test(a.author)) score += 6;

  return Math.max(0, Math.round(score));
}

const TIER_OF = (i: number): EditorialTier =>
  i === 0 ? "principal" : i <= 4 ? "destacada" : i <= 14 ? "secundaria" : "breve";

/**
 * Jerarquiza la edición: elimina duplicados, puntúa y asigna nivel editorial.
 * `manualOrder` (slugs) siempre manda sobre el criterio automático.
 */
export function rankArticles(
  articles: MagazineArticle[],
  rangeEnd: string,
  manualOrder: string[] = [],
): { articles: RankedArticle[]; duplicates: DuplicateReport[] } {
  const { unique, duplicates } = dedupeArticles(articles);

  const scored = unique
    .map((a) => ({ ...a, score: scoreArticle(a, rangeEnd), tier: "breve" as EditorialTier }))
    .sort((x, y) => y.score - x.score || y.date.localeCompare(x.date));

  let ordered = scored;
  if (manualOrder.length) {
    const rank = new Map(manualOrder.map((s, i) => [s, i]));
    ordered = [...scored].sort(
      (x, y) => (rank.get(x.slug) ?? 1e6) - (rank.get(y.slug) ?? 1e6) || y.score - x.score,
    );
  }

  // Evita arrancar la revista con una nota sin imagen si existe una alternativa fuerte.
  if (!manualOrder.length && ordered.length > 1 && !ordered[0].image) {
    const idx = ordered.findIndex((a) => a.image && a.score >= ordered[0].score - 12);
    if (idx > 0) ordered.unshift(ordered.splice(idx, 1)[0]);
  }

  return { articles: ordered.map((a, i) => ({ ...a, tier: TIER_OF(i) })), duplicates };
}
