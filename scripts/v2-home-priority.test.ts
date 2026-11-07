import { expect, test } from "bun:test";
import { rankHomeNews } from "../src/lib/v2/ingest/home-priority";
const now = Date.parse("2026-11-07T14:00:00Z");
const article = (title: string, days = 0) => ({
  title,
  published_at: new Date(now - days * 86400000).toISOString(),
});
test("home puts Mexico and Latin America before newer Hollywood and excludes European filler", () => {
  const articles = [
    article("Jennifer Lopez anuncia película"),
    article("Nuria Roca combina un jersey"),
    article("Shakira confirma concierto", 1),
    article("Gloria Trevi anuncia gira en México", 2),
  ];
  expect(rankHomeNews(articles, now).map((a) => a.title)).toEqual([
    "Gloria Trevi anuncia gira en México",
    "Shakira confirma concierto",
    "Jennifer Lopez anuncia película",
  ]);
});
test("home never promotes stale, future or undated stories to fill spaces", () => {
  expect(
    rankHomeNews(
      [
        article("Gloria Trevi anuncia gira", 8),
        article("Shakira anuncia concierto", -1),
        { title: "Shakira anuncia concierto", published_at: null },
      ],
      now,
    ),
  ).toHaveLength(0);
});
test("international pageants remain in home selection", () => {
  expect(rankHomeNews([article("Miss Universo anuncia la final")], now)).toHaveLength(1);
});
