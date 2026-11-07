import { editorialPriority } from "./editorial-priority";
/** Applies owner priorities to the home page only; archives, permalinks and dates remain intact. */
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
    .sort(
      (a, b) =>
        a.rank.geography - b.rank.geography ||
        a.rank.topic - b.rank.topic ||
        b.timestamp - a.timestamp,
    )
    .map(({ article }) => article);
}
