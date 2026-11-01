import { expect, mock, test } from "bun:test";
import type { AgendaDb } from "../src/lib/v2/agenda/db.server";
const photos = ["Live8", "Cannes", "Apple"].map((name) => ({
  url: `https://upload.wikimedia.org/${name}.jpg`,
  credit: "Photographer",
  license: "https://creativecommons.org/licenses/by/2.0/",
  source: `https://commons.wikimedia.org/wiki/File:${name}.jpg`,
  caption: "Fotografía de archivo de U2",
}));
mock.module("../src/lib/v2/agenda/photos.server", () => ({
  chooseEventPhoto: async (
    _db: unknown,
    _event: unknown,
    _deadline: unknown,
    _cache: unknown,
    accept: (p: (typeof photos)[number]) => Promise<boolean>,
  ) => {
    for (const p of photos) if (await accept(p)) return p;
    return null;
  },
}));
const { repairRepeatedCovers } = await import("../src/lib/v2/agenda/distinct-covers.server");
test("already-published wrong U2 covers are repaired even with zero duplicate images; unrelated subjects stay intact", async () => {
  const rows = ["Joshuatree.JPG", "Neesonandfiennes.jpg", "Neesoncropped.jpg"].map(
    (name, i) =>
      ({
        id: "u2-" + i,
        title: "U2: Tour",
        image_url: "https://upload.wikimedia.org/" + name,
        agenda_fingerprint: "key-" + i,
        country: "MX",
        city: "Ciudad de México",
        venue: "Estadio",
        starts_at: "2027-02-23T06:00:00Z",
        source_url: "https://venue.example.org/events/u2",
      }) as Record<string, unknown>,
  );
  rows.push({
    id: "other",
    title: "Liam Neeson: entrevista",
    image_url: "https://upload.wikimedia.org/Neesoncropped.jpg",
  });
  const registry = new Map<string, string>();
  const db = {
    rpc: async (name: string, args: Record<string, string>) => {
      if (name === "ge_agenda_cover_repair_queue") return { data: [], error: null };
      const owner = registry.get(args.p_image_url);
      if (owner && owner !== args.p_event_key) return { data: false, error: null };
      registry.set(args.p_image_url, args.p_event_key);
      return { data: true, error: null };
    },
    from: (table: string) => {
      const filters: Array<[string, unknown]> = [];
      let patch: Record<string, unknown> | null = null,
        single = false;
      const q = {
        select: () => q,
        or: () => q,
        limit: () => q,
        in: () => q,
        delete: () => q,
        eq: (key: string, value: unknown) => {
          if (key !== "agenda_status") filters.push([key, value]);
          return q;
        },
        update: (value: Record<string, unknown>) => {
          patch = value;
          return q;
        },
        maybeSingle: () => {
          single = true;
          return q;
        },
        then: (resolve: (value: unknown) => unknown) => {
          const selected =
            table === "ge_events"
              ? rows.filter((r) => filters.every(([key, value]) => r[key] === value))
              : [];
          if (patch) selected.forEach((r) => Object.assign(r, patch));
          return Promise.resolve(
            resolve({ data: single ? selected[0] || null : selected, error: null }),
          );
        },
      };
      return q;
    },
  } as unknown as AgendaDb;
  const report = await repairRepeatedCovers(db, Date.now() + 60000, new Map());
  expect(report.repaired).toBe(3);
  expect(report.errors).toEqual([]);
  expect(new Set(rows.slice(0, 3).map((r) => r.image_url)).size).toBe(3);
  expect(rows.slice(0, 3).every((r) => r.agenda_image_license && r.agenda_image_credit)).toBe(true);
  expect(rows[3].image_url).toBe("https://upload.wikimedia.org/Neesoncropped.jpg");
});
