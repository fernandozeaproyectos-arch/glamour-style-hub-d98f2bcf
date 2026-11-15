import { expect, test } from "bun:test";
import { musicCoveragePriority as focus } from "../src/lib/v2/ingest/music-focus";
import { editorialPriority as rank } from "../src/lib/v2/ingest/editorial-priority";
import { rankHomeNews } from "../src/lib/v2/ingest/home-priority";
test("artist coverage prioritizes both metros and explicit venue aliases", () => {
  expect(focus("Enjambre en Guadalajara: sus próximas fechas")).toBe(0);
  expect(focus("Amanda Miguel en el Auditorio Telmex")).toBe(0);
  expect(focus("Caloncho anuncia concierto en CDMX")).toBe(0);
  expect(focus("Miss Universo reúne candidatas en México")).toBe(2);
  expect(rank("Amanda Miguel en el Auditorio Telmex", null).eligible).toBe(true);
  expect(rank("Amanda Miguel en el Auditorio Telmex", null).geography).toBe(0);
});
test("venue service notices and foreign national auditoriums do not get local music boosts", () => {
  expect(focus("Auditorio Telmex renueva el estacionamiento")).toBe(2);
  expect(focus("Concierto en el Auditorio Nacional de Costa Rica")).toBe(1);
});
test("home keeps the newest local music story first without overriding chronological order", () => {
  const now = Date.parse("2026-11-15T01:00:00Z");
  const rows = [
    "Miss Universo México presenta a las candidatas",
    "Enjambre tiene concierto en Guadalajara",
  ].map((title, index) => ({
    title,
    published_at: new Date(now - (index === 0 ? 1000 : 0)).toISOString(),
  }));
  expect(rankHomeNews(rows, now)[0].title).toContain("Enjambre");
});
