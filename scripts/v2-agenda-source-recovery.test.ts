import { expect, test } from "bun:test";
import { discoverAgendaSources } from "../src/lib/v2/agenda/discover.server";
import type { AgendaDb } from "../src/lib/v2/agenda/db.server";

test("a failed linked website returns to the discovery queue once, preserving paused and healthy sources", async () => {
  const sources = [
    {
      id: "bad",
      enabled: true,
      last_error: "source-http-404",
      last_checked_at: "2026-10-31T23:00:00Z",
    },
    {
      id: "paused",
      enabled: false,
      last_error: "source-http-404",
      last_checked_at: "2026-10-31T23:00:00Z",
    },
    { id: "healthy", enabled: true, last_error: null, last_checked_at: "2026-10-31T23:00:00Z" },
  ];
  const venues = sources.map((s) => ({
    id: s.id,
    discovery_source_id: s.id,
    discovery_checked_at: "2026-10-31T21:00:00Z",
    discovery_state: "linked",
  }));
  const db = {
    from: (table: string) => {
      const filters: Array<[string, unknown]> = [];
      let patch: Record<string, unknown> | null = null;
      const q = {
        select: () => q,
        limit: () => q,
        eq: (key: string, value: unknown) => {
          filters.push([key, value]);
          return q;
        },
        update: (value: Record<string, unknown>) => {
          patch = value;
          return q;
        },
        then: (resolve: (value: unknown) => unknown) => {
          const rows = (table === "ge_agenda_sources" ? sources : venues) as unknown as Record<
            string,
            unknown
          >[];
          const selected = rows.filter((row) =>
            filters.every(([key, value]) => row[key] === value),
          );
          if (patch) selected.forEach((row) => Object.assign(row, patch));
          return Promise.resolve(resolve({ data: selected, error: null }));
        },
      };
      return q;
    },
    rpc: async () => ({ data: [], error: null }),
  } as unknown as AgendaDb;
  const first = await discoverAgendaSources(db, "fixture-run", Date.now() + 1000);
  expect(first.requeued).toBe(1);
  expect(first.errors).toEqual([]);
  expect(venues.find((v) => v.id === "bad")?.discovery_state).toBe("pending");
  expect(venues.find((v) => v.id === "paused")?.discovery_state).toBe("linked");
  expect(venues.find((v) => v.id === "healthy")?.discovery_state).toBe("linked");
  expect(venues.find((v) => v.id === "bad")?.discovery_source_id).toBe("bad");
  const second = await discoverAgendaSources(db, "fixture-run-2", Date.now() + 1000);
  expect(second.requeued).toBe(0);
});
