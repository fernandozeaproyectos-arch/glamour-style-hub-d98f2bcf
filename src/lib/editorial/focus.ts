import type { DraftArticle } from "./types";

const MEXICO =
  /\b(mexico|cdmx|guadalajara|monterrey|puebla|leon|queretaro|merida|tijuana|veracruz|aguascalientes|toluca|cancun)\b|ciudad de mexico/;
const LATAM =
  /\b(colombia|venezuela|peru|ecuador|bolivia|argentina|chile|uruguay|paraguay|brasil|panama|cuba)\b|puerto rico|costa rica|republica dominicana|latinoamerica/;
const USA =
  /\b(usa|miami|houston|chicago|dallas)\b|estados unidos|united states|new york|nueva york|los angeles/;
const MUSIC = /\b(concierto|conciertos|cantante|cantantes|gira|festival|musica|grupo|banda)\b/;
const REALITY = /la casa de los famosos|la granja|masterchef|exatlon|quien es la mascara/;

function haystack(d: DraftArticle): string {
  return [d.title, d.excerpt, d.tags.join(" "), d.categorySlug]
    .join(" ")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function isFocusDraft(d: DraftArticle): boolean {
  const h = haystack(d);
  return MEXICO.test(h) || MUSIC.test(h) || REALITY.test(h) || d.categorySlug === "certamenes";
}

/** Geography is independent of topic: a concert abroad is not classified as Mexico. */
export function editorialPriority(d: DraftArticle): number {
  const h = haystack(d);
  const region = MEXICO.test(h) ? 0 : LATAM.test(h) ? 1 : USA.test(h) ? 2 : 3;
  const topic = MUSIC.test(h) ? 0 : REALITY.test(h) ? 1 : d.categorySlug === "celebridades" ? 2 : 3;
  return region * 10 + topic;
}

export function enforceFocusQuota(
  drafts: DraftArticle[],
  maxTotal = drafts.length,
  preserveOrder = false,
): DraftArticle[] {
  const sorted = preserveOrder
    ? [...drafts]
    : [...drafts].sort((a, b) => editorialPriority(a) - editorialPriority(b));
  const focus = sorted.filter(isFocusDraft);
  const other = sorted.filter((d) => !isFocusDraft(d));
  const total = Math.max(0, maxTotal);
  const otherSlots = Math.floor(total * 0.3);
  const chosen = [...focus.slice(0, total - otherSlots), ...other.slice(0, otherSlots)];
  // Fill spare slots from either group; no topic is lost just because focus is scarce.
  for (const draft of sorted) {
    if (chosen.length >= total) break;
    if (!chosen.includes(draft)) chosen.push(draft);
  }
  return preserveOrder
    ? chosen
    : chosen.sort((a, b) => editorialPriority(a) - editorialPriority(b));
}
