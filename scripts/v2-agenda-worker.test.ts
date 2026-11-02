import { beforeEach, expect, mock, test } from "bun:test";
import type { EventCandidate } from "../src/lib/v2/agenda/parse";
type Row = Record<string, unknown>;
const source = {
  id: "source-a",
  name: "Fuente oficial de prueba",
  url: "https://venue.example.org/",
  country: "MX",
  city: "Ciudad de México",
  venue: "Arena",
  timezone: "America/Mexico_City",
  format: "rss",
  enabled: true,
  cursor: 0,
  failures: 0,
  next_check_at: "2026-01-01T00:00:00Z",
  last_checked_at: null,
  last_success_at: null,
  last_error: null,
  last_candidates: 0,
  lease_id: null as string | null,
};
let tables: Record<string, Row[]> = {};
let candidates: EventCandidate[] = [];
let imageOk = true;
let sourceError = false;
let insertError = false;
let counter = 0;
let photoAvailable = true;
let advancePhotoClock: (() => void) | null = null;
const db = {
  from: (name: string) => {
    const filters: Array<[string, unknown]> = [];
    let operation = "select",
      payload: Row = {},
      single = false,
      conflict = "";
    const q = {
      select: () => q,
      eq: (key: string, value: unknown) => {
        filters.push([key, value]);
        return q;
      },
      limit: () => q,
      is: (key: string, value: unknown) => {
        filters.push([key, value]);
        return q;
      },
      maybeSingle: () => {
        single = true;
        return q;
      },
      insert: (value: Row) => {
        operation = "insert";
        payload = value;
        return q;
      },
      update: (value: Row) => {
        operation = "update";
        payload = value;
        return q;
      },
      upsert: (value: Row, opts?: { onConflict?: string }) => {
        operation = "upsert";
        payload = value;
        conflict = opts?.onConflict || "";
        return q;
      },
      delete: () => {
        operation = "delete";
        return q;
      },
      then: (resolve: (v: unknown) => unknown) => {
        const rows = tables[name] || (tables[name] = []);
        let found = rows.filter((r) =>
          filters.every(([k, v]) => (v === null ? r[k] == null : r[k] === v)),
        );
        if (operation === "insert") {
          if (name === "ge_events" && insertError)
            return Promise.resolve(resolve({ data: null, error: { code: "unavailable" } }));
          const row = { id: `id-${++counter}`, ...payload };
          rows.push(row);
          found = [row];
        }
        if (operation === "upsert") {
          const keys = conflict.split(",").filter(Boolean);
          const row = keys.length
            ? rows.find((r) => keys.every((k) => r[k] === payload[k]))
            : undefined;
          if (row) {
            Object.assign(row, payload);
            found = [row];
          } else {
            const added = { id: `id-${++counter}`, ...payload };
            rows.push(added);
            found = [added];
          }
        }
        if (operation === "update") found.forEach((r) => Object.assign(r, payload));
        if (operation === "delete") tables[name] = rows.filter((r) => !found.includes(r));
        return Promise.resolve(resolve({ data: single ? found[0] || null : found, error: null }));
      },
    };
    return q;
  },
  rpc: async (_name: string, args: { p_run_id: string }) => {
    source.lease_id = args.p_run_id;
    return { data: [source], error: null };
  },
};
mock.module("../src/lib/v2/agenda/db.server", () => ({ agendaDb: async () => db }));
mock.module("../src/lib/v2/agenda/targets.server", () => ({
  getAgendaTargets: async () => ({ available: false, cities: [], errors: [] }),
}));
mock.module("../src/lib/v2/agenda/catalog-sources.server", () => ({
  registerCatalogSources: async () => ({ added: 0, errors: [] }),
}));
mock.module("../src/lib/v2/agenda/discover.server", () => ({
  discoverAgendaSources: async () => ({
    installed: true,
    checked: 0,
    linked: 0,
    review: 0,
    errors: [],
  }),
}));
mock.module("../src/lib/v2/agenda/collect.server", () => ({
  collectAgendaSource: async () => {
    if (sourceError) throw new Error("source-http-403");
    return { candidates, checked: 2, issues: [], cursor: 3 };
  },
}));
mock.module("../src/lib/v2/agenda/photos.server", () => ({
  chooseEventPhoto: async (_db: unknown, event: EventCandidate) => {
    advancePhotoClock?.();
    if (!photoAvailable) return null;
    return {
      url: "https://upload.wikimedia.org/" + encodeURIComponent(event.startsAt) + ".jpg",
      credit: "Autora",
      license: "https://creativecommons.org/licenses/by/4.0/",
      source: "https://commons.wikimedia.org/wiki/File:Test.jpg",
      caption: "Foto de archivo",
    };
  },
}));
mock.module("../src/lib/v2/agenda/transport.server", () => ({ verifyImage: async () => imageOk }));
mock.module("../src/lib/v2/agenda/distinct-covers.server", () => ({
  reserveEventPhoto: async () => true,
  repairRepeatedCovers: async () => ({ checked: 0, repaired: 0, review: 0, errors: [] }),
}));
const { runAgendaCycle, eventFingerprint } = await import("../src/lib/v2/agenda/cycle.server");
function event(day: number): EventCandidate {
  const d = new Date(Date.now() + day * 86400000).toISOString().slice(0, 10);
  return {
    title: "Concierto de prueba",
    sourceUrl: "https://venue.example.org/show",
    startsAt: d + "T20:00:00.000Z",
    endsAt: null,
    startsOn: d,
    datePrecision: "datetime",
    visibleUntil: d + "T20:00:00.000Z",
    country: "MX",
    city: "Ciudad de México",
    venue: "Arena",
    image: null,
    ticketUrl: null,
    category: "concierto",
    status: "scheduled",
    performers: ["Artista"],
    imageLicense: null,
    imageCredit: null,
  };
}
beforeEach(() => {
  counter = 0;
  tables = { ge_agenda_sources: [source] };
  candidates = [event(10), event(12)];
  sourceError = false;
  insertError = false;
  imageOk = true;
  photoAvailable = true;
  advancePhotoClock = null;
  source.failures = 0;
  source.lease_id = null;
});
test("two performances on one official URL are stored with genuine confirmations and repeat without duplication", async () => {
  const first = await runAgendaCycle();
  expect(first.created).toBe(2);
  expect(first.publications).toHaveLength(2);
  expect(first.publications.every((p) => p.id && p.url.includes("/agenda/"))).toBe(true);
  expect(new Set(tables.ge_events.map((e) => e.source_url)).size).toBe(1);
  expect(new Set(tables.ge_events.map((e) => e.agenda_fingerprint)).size).toBe(2);
  expect(new Set(tables.ge_events.map((e) => e.image_url)).size).toBe(2);
  const second = await runAgendaCycle();
  expect(second.created).toBe(0);
  expect(tables.ge_events).toHaveLength(2);
  expect(tables.ge_agenda_runs.at(-1)?.status).toBe("completed");
});
test("an inaccessible cover keeps the candidate in private review and publishes nothing", async () => {
  imageOk = false;
  const r = await runAgendaCycle();
  expect(r.created).toBe(0);
  expect(r.review).toBe(2);
  expect(tables.ge_agenda_reviews).toHaveLength(2);
  expect(r.reviewReasons).toEqual({ "image-not-accessible": 2 });
  expect(r.reviewWaiting).toBe(0);
  const repeated = await runAgendaCycle();
  expect(repeated.reviewReasons).toEqual({ "image-not-accessible": 2 });
  expect(repeated.reviewWaiting).toBe(2);
  expect(repeated.created).toBe(0);
});
test("an exhausted cycle retries the photo next cycle instead of declaring it unavailable for six hours", async () => {
  const actualNow = Date.now;
  let clock = actualNow();
  Date.now = () => clock;
  candidates = [event(10)];
  photoAvailable = false;
  advancePhotoClock = () => {
    clock += 190000;
  };
  try {
    const r = await runAgendaCycle();
    expect(r.created).toBe(0);
    expect(r.reviewReasons).toEqual({ "photo-budget-exhausted": 1 });
    expect(Date.parse(String(tables.ge_agenda_reviews[0].retry_after)) - clock).toBe(30 * 60000);
  } finally {
    Date.now = actualNow;
    advancePhotoClock = null;
  }
});
test("manual existing events remain untouched", async () => {
  tables.ge_events = [
    {
      id: "manual",
      title: candidates[0].title,
      starts_at: candidates[0].startsAt,
      source_url: candidates[0].sourceUrl,
      image_url: "manual-photo",
    },
  ];
  candidates = candidates.slice(0, 1);
  const r = await runAgendaCycle();
  expect(r.created).toBe(0);
  expect(tables.ge_events[0].image_url).toBe("manual-photo");
});
test("an explicit cancellation updates the managed event even if its photo later fails", async () => {
  const e = event(10);
  tables.ge_events = [
    {
      id: "managed",
      agenda_fingerprint: await eventFingerprint(e),
      agenda_source_id: source.id,
      image_url: "prior-photo",
      agenda_status: "scheduled",
    },
  ];
  candidates = [{ ...e, status: "cancelled" }];
  imageOk = false;
  const r = await runAgendaCycle();
  expect(r.updated).toBe(1);
  expect(tables.ge_events[0].agenda_status).toBe("cancelled");
  expect(tables.ge_events[0].image_url).toBe("prior-photo");
});
test("source errors are logged and release their lease with backoff", async () => {
  sourceError = true;
  const r = await runAgendaCycle();
  expect(r.created).toBe(0);
  expect(r.errors[0]).toContain("source-http-403");
  expect(tables.ge_agenda_runs.at(-1)?.status).toBe("failed");
  expect(source.lease_id).toBeNull();
  expect(source.failures).toBe(1);
});
test("a rejected database insert never counts as published", async () => {
  insertError = true;
  const r = await runAgendaCycle();
  expect(r.created).toBe(0);
  expect(r.publications).toHaveLength(0);
  expect(r.errors[0]).toContain("event-insert-unavailable");
});

test("two different performance times on the same calendar day are not collapsed", async () => {
  const e = event(20);
  candidates = [
    e,
    {
      ...e,
      startsAt: e.startsAt.replace("20:00", "22:00"),
      visibleUntil: e.visibleUntil.replace("20:00", "22:00"),
    },
  ];
  const r = await runAgendaCycle();
  expect(r.created).toBe(2);
  expect(tables.ge_events).toHaveLength(2);
});

test("large RSS progresses past its first twelve existing covers and can fill more than thirty events", async () => {
  candidates = Array.from({ length: 40 }, (_, i) => event(i + 1));
  expect((await runAgendaCycle()).created).toBe(12);
  // PostgreSQL serializes UTC instants differently from the RSS parser.
  for (const row of tables.ge_events) {
    for (const key of ["starts_at", "agenda_visible_until"])
      row[key] = String(row[key]).replace(".000Z", "+00:00");
  }
  expect((await runAgendaCycle()).created).toBe(12);
  expect((await runAgendaCycle()).created).toBe(12);
  expect((await runAgendaCycle()).created).toBe(4);
  expect(tables.ge_events).toHaveLength(40);
  expect(new Set(tables.ge_events.map((e) => e.image_url)).size).toBe(40);
  expect((await runAgendaCycle()).created).toBe(0);
});
