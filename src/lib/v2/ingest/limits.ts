export const MAX_NEWS_PER_RUN = 5;
export const MAX_NEWS_PER_DAY = 50;
export const INGEST_INTERVAL_MINUTES = 30;

export function bogotaDayStart(now = new Date()): string {
  const date = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  return `${date}T00:00:00-05:00`;
}
/** Rotate source order so a fixed first source cannot dominate every edition. */
export function rotateSources<T>(sources: T[], now = Date.now()): T[] {
  if (!sources.length) return [];
  const offset = Math.floor(now / (INGEST_INTERVAL_MINUTES * 60000)) % sources.length;
  return [...sources.slice(offset), ...sources.slice(0, offset)];
}
/** Owner-authorized catch-up batch: 60 existed before the change; allow five more only on this Bogotá day. */
export function dailyNewsLimit(now = new Date()): number {
  return bogotaDayStart(now).slice(0, 10) === "2026-10-30" ? 65 : MAX_NEWS_PER_DAY;
}
export function editionCapacity(publishedToday: number, now = new Date()): number {
  return Math.max(0, Math.min(MAX_NEWS_PER_RUN, dailyNewsLimit(now) - publishedToday));
}

/** Five distinct sections per edition; the omitted section rotates when there are six. */
export function editionCategories(slugs: string[], now = Date.now()): Set<string> {
  return new Set(rotateSources([...new Set(slugs)].sort(), now).slice(0, MAX_NEWS_PER_RUN));
}
