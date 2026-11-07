export const MAX_NEWS_PER_RUN = 5;
export const MAX_NEWS_PER_DAY: number | null = null;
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
/** Owner removed the daily quota permanently on 2026-11-07. Null means no daily stop. */
export function dailyNewsLimit(_now = new Date()): number | null {
  return null;
}
export function editionCapacity(_publishedToday: number, _now = new Date()): number {
  return MAX_NEWS_PER_RUN;
}

/** Five distinct sections per edition; the omitted section rotates when there are six. */
export function editionCategories(slugs: string[], now = Date.now()): Set<string> {
  return new Set(rotateSources([...new Set(slugs)].sort(), now).slice(0, MAX_NEWS_PER_RUN));
}
