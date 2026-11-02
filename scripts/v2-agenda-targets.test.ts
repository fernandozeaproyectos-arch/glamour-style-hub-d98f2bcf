import { expect, test } from "bun:test";
import {
  targetsFromEvents,
  compareAgendaAreas,
  recordCityChange,
  areaDeficit,
} from "../src/lib/v2/agenda/targets";
import { getAgendaTargets } from "../src/lib/v2/agenda/targets.server";
import {
  missingCatalogSources,
  registerCatalogSources,
} from "../src/lib/v2/agenda/catalog-sources.server";
import type { AgendaDb } from "../src/lib/v2/agenda/db.server";

test("all 50 cities retain a 31-event target, grouping physical municipalities without double-counting", () => {
  const row = { id: "one", country: "MX", city: "Zapopan" };
  const c = targetsFromEvents([
    row,
    row,
    { id: "two", country: "MX", city: "Tlajomulco de Zúñiga" },
  ]);
  expect(c.cities).toHaveLength(50);
  expect(new Set(c.cities.map((c) => c.country)).size).toBe(17);
  expect(c.cities.find((c) => c.city === "Guadalajara")).toMatchObject({
    events: 2,
    remaining: 29,
    target: 31,
  });
  expect(c.cities.find((c) => c.city === "Cancún")).toMatchObject({ events: 0, remaining: 31 });
  recordCityChange(c, "MX", "Zapopan", 30);
  expect(areaDeficit(c, "MX", "Guadalajara")).toBe(0);
  recordCityChange(c, "MX", "Zapopan", -2);
  expect(areaDeficit(c, "MX", "Guadalajara")).toBe(1);
});
test("Mexico leads, then the least-covered cities; international cities remain in the queue", () => {
  const c = targetsFromEvents([{ id: "a", country: "MX", city: "Ciudad de México" }]);
  const ordered = [
    { country: "CO", city: "Bogotá" },
    { country: "MX", city: "Ciudad de México" },
    { country: "MX", city: "Cancún" },
  ].sort((a, b) => compareAgendaAreas(a, b, c));
  expect(ordered.map((c) => c.city)).toEqual(["Cancún", "Ciudad de México", "Bogotá"]);
});
test("all 304 supplied venues are measured; a full city does not conceal an empty venue", () => {
  const rows = Array.from({ length: 31 }, (_, i) => ({
    id: String(i),
    country: "MX",
    city: "Ciudad de México",
    venue: "Auditorio Nacional",
  }));
  const c = targetsFromEvents(rows);
  expect(c.venues).toHaveLength(304);
  expect(c.venues?.find((v) => v.name === "Auditorio Nacional")).toMatchObject({
    events: 31,
    remaining: 0,
  });
  expect(
    c.venues?.find((v) => v.country === "MX" && v.name === "Palacio de los Deportes"),
  ).toMatchObject({
    events: 0,
    remaining: 31,
  });
  expect(c.cities.find((v) => v.city === "Ciudad de México")?.remaining).toBe(0);
  const areas = [
    { country: "MX", city: "Ciudad de México", venue: "Auditorio Nacional" },
    { country: "MX", city: "Ciudad de México", venue: "Palacio de los Deportes" },
  ].sort((a, b) => compareAgendaAreas(a, b, c));
  expect(areas[0].venue).toBe("Palacio de los Deportes");
  recordCityChange(c, "MX", "Ciudad de México", 1, "Palacio de los Deportes");
  expect(
    c.venues?.find((v) => v.country === "MX" && v.name === "Palacio de los Deportes")?.remaining,
  ).toBe(30);
  expect(c.venues?.filter((v) => !v.active).every((v) => v.target === 0 && v.remaining === 0)).toBe(
    true,
  );
});

test("coverage reads all result pages and never reports a failed query as zero coverage", async () => {
  const ranges: number[] = [];
  let fail = false;
  const db = {
    from: (name: string) => {
      expect(name).toBe("ge_events");
      const q = {
        select: () => q,
        eq: () => q,
        not: () => q,
        or: () => q,
        order: () => q,
        range: async (start: number, end: number) => {
          expect(end - start).toBe(999);
          ranges.push(start);
          return {
            error: fail ? { code: "PGRST000" } : null,
            data: Array.from({ length: start ? 2 : 1000 }, (_, i) => ({
              id: String(start + i),
              country: "MX",
              city: "Puebla",
            })),
          };
        },
      };
      return q;
    },
  } as unknown as AgendaDb;
  const c = await getAgendaTargets(db);
  expect(ranges).toEqual([0, 1000]);
  expect(c.cities.find((c) => c.city === "Puebla")?.events).toBe(1002);
  fail = true;
  expect(await getAgendaTargets(db)).toEqual({
    available: false,
    cities: [],
    errors: ["coverage-read-PGRST000"],
  });
});

test("catalog registration preserves an existing paused venue, including an alternative listing URL", () => {
  const missing = missingCatalogSources([
    {
      url: "https://www.auditorio.com.mx/cartelera/",
      country: "MX",
      city: "Ciudad de México",
      venue: "Auditorio Nacional",
      enabled: false,
    },
    {
      url: "https://www.auditorio-telmex.com/agenda",
      country: "MX",
      city: "Zapopan",
      venue: "Auditorio Telmex",
    },
  ]);
  expect(missing.some((v) => v.name === "Auditorio Nacional")).toBe(false);
  expect(missing.some((v) => v.name === "Auditorio Telmex")).toBe(false);
  expect(missing.some((v) => v.name === "Foro GNP Seguros")).toBe(true);
  expect(missing.some((v) => v.country === "BR")).toBe(true);
});
test("new metadata targets are inserted idempotently with the verified physical city and no venue verification", async () => {
  let stored: Array<Record<string, unknown>> = [];
  const db = {
    from: (name: string) => {
      expect(name).toBe("ge_agenda_sources");
      return {
        select: async () => ({ data: [], error: null }),
        upsert: (rows: Array<Record<string, unknown>>, options: unknown) => {
          stored = rows;
          expect(options).toEqual({ onConflict: "url", ignoreDuplicates: true });
          return {
            select: async () => ({ data: rows.map((_, i) => ({ id: String(i) })), error: null }),
          };
        },
      };
    },
  } as unknown as AgendaDb;
  const r = await registerCatalogSources(db);
  expect(r.added).toBe(37);
  expect(stored.find((v) => v.name === "Auditorio Telmex")?.city).toBe("Zapopan");
  expect(stored.find((v) => v.name === "Estadio BBVA")?.city).toBe("Guadalupe");
  expect(stored.some((v) => "status" in v || "next_check_at" in v || "cursor" in v)).toBe(false);
});
