/**
 * Clasificador editorial: decide si un draft encaja en el FOCO PRINCIPAL
 * de GlamouryEstilo — modelos latinoamericanas y participantes de Miss
 * Universo y otros certámenes relacionados.
 *
 * Se aplica en el orquestador para garantizar una mezcla 70/30:
 *   · 70% certámenes, modelos y realities prioritarios.
 *   · 30% celebridades, entretenimiento, belleza y moda.
 */
import type { DraftArticle } from "./types";

const PAGEANT_KEYWORDS = [
  "miss universo", "miss universe", "mexicana universal", "miss méxico",
  "miss mexico", "miss world", "miss mundo", "miss international",
  "miss internacional", "miss grand", "miss supranational", "miss earth",
  "miss tierra", "señorita colombia", "miss venezuela", "miss perú",
  "miss peru", "miss ecuador", "miss bolivia", "miss argentina",
  "miss chile", "miss república dominicana", "miss republica dominicana",
  "miss puerto rico", "miss panamá", "miss panama", "miss costa rica",
  "miss guatemala", "miss honduras", "miss el salvador", "miss nicaragua",
  "miss paraguay", "miss uruguay", "miss brasil", "miss brazil",
  "miss cuba", "reina", "reinas", "certamen", "certámenes", "certamenes",
  "corona", "candidata", "candidatas", "concursante",
];

const LATAM_COUNTRIES = [
  "méxico", "mexico", "venezuela", "colombia", "perú", "peru", "ecuador",
  "bolivia", "argentina", "chile", "uruguay", "paraguay", "brasil",
  "brazil", "república dominicana", "republica dominicana", "puerto rico",
  "cuba", "panamá", "panama", "costa rica", "guatemala", "honduras",
  "el salvador", "nicaragua", "latina", "latino", "latinoamericana",
  "latinoamericano", "latinoamérica", "latinoamerica",
];

const MODEL_KEYWORDS = [
  "modelo", "modelos", "pasarela", "pasarelas", "top model",
  "supermodelo", "supermodel", "agencia de modelos",
];

const REALITY_KEYWORDS = [
  "la casa de los famosos", "la granja", "masterchef", "exatlón", "exatlon",
  "quién es la máscara", "quien es la mascara", "top chef", "nuestra belleza latina",
];

const MEXICO_PRIORITY = [
  "méxico", "mexico", "cdmx", "ciudad de méxico", "guadalajara", "monterrey",
  "puebla", "león", "leon", "querétaro", "queretaro", "mérida", "merida",
  "tijuana", "veracruz", "aguascalientes", "auditorio", "arena", "estadio",
  "teatro", "palenque", "feria", "festival", "concierto",
];

function haystack(d: DraftArticle): string {
  return [d.title, d.excerpt, (d.tags ?? []).join(" "), d.categorySlug]
    .join(" ")
    .toLowerCase();
}

/**
 * Devuelve true si el draft pertenece al foco principal: certámenes
 * (independiente de país) o modelos/temas latinoamericanos.
 */
export function isFocusDraft(d: DraftArticle): boolean {
  const h = haystack(d);
  if (d.categorySlug === "certamenes") return true;
  if (PAGEANT_KEYWORDS.some((k) => h.includes(k))) return true;
  if (REALITY_KEYWORDS.some((k) => h.includes(k))) return true;

  const hasLatam = LATAM_COUNTRIES.some((k) => h.includes(k));
  const hasModel = MODEL_KEYWORDS.some((k) => h.includes(k));
  if (hasLatam && hasModel) return true;

  return false;
}

/** México primero; después certámenes/realities y finalmente el resto. */
export function editorialPriority(d: DraftArticle): number {
  const h = haystack(d);
  if (MEXICO_PRIORITY.some((k) => h.includes(k))) return 0;
  if (isFocusDraft(d)) return 1;
  return 2;
}

/**
 * Aplica la cuota 70/30 sobre una lista de candidatos.
 * Mantiene el orden original dentro de cada grupo.
 *
 * @param drafts candidatos en orden de prioridad
 * @param maxTotal tope superior de publicaciones del ciclo (default sin tope)
 */
export function enforceFocusQuota(
  drafts: DraftArticle[],
  maxTotal?: number,
): DraftArticle[] {
  const focus = drafts.filter(isFocusDraft);
  const other = drafts.filter((d) => !isFocusDraft(d));

  const total = maxTotal ?? drafts.length;
  // 30% otras para conservar celebridades, entretenimiento, belleza y moda.
  const otherSlots = Math.max(0, Math.floor(total * 0.3));
  const focusSlots = Math.max(0, total - otherSlots);

  const chosen: DraftArticle[] = [
    ...focus.slice(0, focusSlots),
    ...other.slice(0, otherSlots),
  ];

  // Si no había suficiente contenido general para llenar el 30%, completar con foco.
  if (chosen.length < total) {
    const taken = new Set(chosen);
    for (const d of focus) {
      if (chosen.length >= total) break;
      if (!taken.has(d)) chosen.push(d);
    }
  }

  return chosen;
}
