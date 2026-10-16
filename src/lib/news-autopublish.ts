import { bogotaDayRange } from "./mcp/editorial-policy";

export const HOURLY_LIMIT = 5;
export const DAILY_LIMIT = 50;

/** Vigencia: the story_key must carry a YYYY-MM-DD within 3 days back / 30 ahead (Bogotá). */
export function storyIsCurrent(storyKey: string, now = new Date()): boolean {
  const m = storyKey.match(/(20\d\d)-(\d\d)-(\d\d)/);
  if (!m) return false;
  const event = Date.parse(`${m[1]}-${m[2]}-${m[3]}T00:00:00-05:00`);
  const today = Date.parse(bogotaDayRange(now).start);
  const days = (event - today) / 86_400_000;
  return days >= -3 && days <= 30;
}

/** Editorial quality for public articles: 3-6 paragraphs, enough real text. */
export function qualityOk(paragraphs: string[]): boolean {
  return paragraphs.length >= 3 && paragraphs.length <= 6 && paragraphs.join(" ").length >= 400;
}

export function quotaLeft(lastHour: number, today: number): number {
  return Math.max(0, Math.min(HOURLY_LIMIT - lastHour, DAILY_LIMIT - today));
}
