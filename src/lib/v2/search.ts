export const SEARCH_PAGE_SIZE = 12;
export type SearchKind = "todo" | "noticias" | "eventos";

export function normalizeSearch(input: Record<string, unknown>) {
  const q =
    typeof input.q === "string"
      ? input.q
          .normalize("NFC")
          .replace(/[\p{Cc}\p{Cf}]/gu, " ")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 100)
      : "";
  const tipo: SearchKind =
    input.tipo === "noticias" || input.tipo === "eventos" ? input.tipo : "todo";
  const page = Number(input.pagina);
  const pagina = Number.isSafeInteger(page) && page > 0 && page <= 1000 ? page : 1;
  return { q, tipo, pagina };
}

/** Only letters and numbers enter PostgREST's filter grammar; match every word across the allowed fields. */
export function searchFilter(q: string, fields: string[]): string | null {
  const words = [...new Set(q.match(/[\p{L}\p{N}]+/gu) || [])].slice(0, 8);
  if (q.length < 2 || !words.length || !words.some((word) => word.length >= 2)) return null;
  return `and(${words.map((word) => `or(${fields.map((field) => `${field}.ilike.%${word}%`).join(",")})`).join(",")})`;
}
