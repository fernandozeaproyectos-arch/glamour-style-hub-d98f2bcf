export const EDITORIAL_DAILY_LIMIT = 50;
export const EDITORIAL_TIME_ZONE = "America/Bogota";

/** Same subject, occurrence and news angle stays the same story across titles. */
export function normalizeStoryKey(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9|]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function bogotaDayRange(now = new Date()): { start: string; end: string } {
  const date = new Intl.DateTimeFormat("en-CA", {
    timeZone: EDITORIAL_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const start = new Date(`${date}T00:00:00-05:00`);
  return { start: start.toISOString(), end: new Date(start.getTime() + 86_400_000).toISOString() };
}
