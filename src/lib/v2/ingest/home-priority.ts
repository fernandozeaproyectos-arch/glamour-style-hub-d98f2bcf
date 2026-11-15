import { editorialPriority } from "./editorial-priority";
/** Home page only: owner rule 2026-11-14 — newest published first; editorial priority only gates eligibility. Archives, permalinks and dates remain intact. */
export function rankHomeNews<T extends { title: string; published_at: string | null }>(
  articles: T[],
  now = Date.now(),
): T[] {
  const cutoff = now - 7 * 24 * 60 * 60 * 1000;
  return articles
    .map((article) => ({
      article,
      rank: editorialPriority(article.title, null),
      timestamp: Date.parse(article.published_at || ""),
    }))
    .filter(
      ({ rank, timestamp }) =>
        rank.eligible && Number.isFinite(timestamp) && timestamp >= cutoff && timestamp <= now,
    )
    // Regla del propietario (2026-11-14): el Home muestra siempre lo publicado
    // más recientemente; la prioridad editorial solo decide elegibilidad.
    .sort((a, b) => b.timestamp - a.timestamp)
    .map(({ article }) => article);
}
