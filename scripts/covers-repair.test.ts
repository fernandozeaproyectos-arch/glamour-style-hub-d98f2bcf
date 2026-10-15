import { test, expect } from "bun:test";
import { encode } from "jpeg-js";
import { repairCovers } from "../src/lib/covers/repair.server";
import type { CoverDb } from "../src/lib/covers/db.server";
const pixels = new Uint8Array(320 * 200 * 4);
for (let i = 0; i < pixels.length; i++) pixels[i] = (i * 37 + Math.floor(i / 173)) % 256;
const jpg = new Uint8Array(encode({ width: 320, height: 200, data: pixels }, 80).data);
function database(jobs: unknown[], rows: Record<string, Record<string, unknown>[]>) {
  const updates: Array<{
    table: string;
    patch: Record<string, unknown>;
    filters: Record<string, unknown>;
  }> = [];
  let blobs = 0;
  const db = {
    rpc: async () => ({ data: jobs.length ? [jobs.shift()] : [], error: null }),
    storage: {
      from: () => ({
        upload: async () => {
          blobs++;
          return { error: null };
        },
      }),
    },
    from: (table: string) => {
      let patch: Record<string, unknown> | undefined;
      const filters: Record<string, unknown> = {};
      const execute = () => {
        const found = (rows[table] ?? []).filter((row) =>
          Object.entries(filters).every(([key, value]) => row[key] === value),
        );
        if (patch) {
          updates.push({ table, patch, filters: { ...filters } });
          for (const row of found) Object.assign(row, patch);
        }
        return { data: found, error: null };
      };
      const q = {
        eq: (k: string, v: unknown) => {
          filters[k] = v;
          return q;
        },
        is: (k: string, v: unknown) => {
          filters[k] = v;
          return q;
        },
        select: () => q,
        update: (p: Record<string, unknown>) => {
          patch = p;
          return q;
        },
        upsert: async () => ({ error: null }),
        maybeSingle: async () => ({ data: execute().data[0] ?? null, error: null }),
        then: (resolve: (v: unknown) => unknown) => Promise.resolve(execute()).then(resolve),
      };
      return q;
    },
  } as unknown as CoverDb;
  return { db, updates, blobs: () => blobs };
}
function commons(file = "Timbiriche.jpg", subject = "Timbiriche") {
  return Response.json({
    query: {
      pages: {
        1: {
          title: `File:${file}`,
          imageinfo: [
            {
              url: `https://upload.wikimedia.org/wikipedia/commons/a/ad/${file}`,
              descriptionurl: `https://commons.wikimedia.org/wiki/File:${file}`,
              mime: "image/jpeg",
              mediatype: "BITMAP",
              width: 1200,
              height: 800,
              extmetadata: {
                Artist: { value: "Fixture photographer" },
                LicenseShortName: { value: "CC BY 2.0" },
                LicenseUrl: { value: "https://creativecommons.org/licenses/by/2.0/" },
                ImageDescription: { value: `Photograph of ${subject} in concert` },
              },
            },
          ],
        },
      },
    },
  });
}
async function context(run: () => Promise<void>, request: typeof fetch) {
  const prior = globalThis.fetch,
    project = process.env.SUPABASE_URL;
  globalThis.fetch = request;
  process.env.SUPABASE_URL = "https://project.supabase.co";
  try {
    await run();
  } finally {
    globalThis.fetch = prior;
    if (project === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = project;
  }
}
test("repairs legacy article URLs and preserves publication status and content", async () => {
  const article = {
    id: "article-1",
    is_published: true,
    content: "Original professional copy",
    cover_image_alt: "Timbiriche, archivo",
    cover_image_url: "https://upload.wikimedia.org/wikipedia/commons/0/00/Timbiriche.jpg",
  };
  const fixture = database(
    [{ id: "job-1", kind: "article", entity_id: "article-1", attempts: 1 }],
    { articles: [article], cover_jobs: [{ id: "job-1" }] },
  );
  await context(
    async () => {
      const result = await repairCovers(fixture.db);
      expect(result.results[0].status).toBe("ready");
      expect(article.cover_image_url).toContain("/api/public/covers/");
      expect(article.content).toStartWith("Original professional copy");
      expect(article.is_published).toBe(true);
      expect(fixture.blobs()).toBe(2);
    },
    (async (url: unknown) =>
      String(url).includes("/w/api.php")
        ? commons()
        : new Response(jpg, { headers: { "content-type": "image/jpeg" } })) as typeof fetch,
  );
});
test("unresolved photo does not stop the rest of the queue or replace another event", async () => {
  const first = { id: "event-1", is_published: true, image_url: null, artists: [], source_url: "https://official.example/event", name: "No licensed image" };
  const fixture = database(
    [
      { id: "job-1", kind: "agenda", entity_id: "event-1", attempts: 1 },
      { id: "job-2", kind: "article", entity_id: "article-2", attempts: 1 },
    ],
    {
      agenda_events: [first],
      articles: [
        {
          id: "article-2",
          is_published: true,
          content: "Text",
          cover_image_alt: "Archive",
          cover_image_url: "https://upload.wikimedia.org/wikipedia/commons/0/00/Timbiriche.jpg",
        },
      ],
      cover_jobs: [{ id: "job-1" }, { id: "job-2" }],
    },
  );
  await context(
    async () => {
      const result = await repairCovers(fixture.db);
      expect(result.results.map((r) => r.status)).toEqual(["needs_review", "ready"]);
      expect(first.image_url).toBeNull();
      // Venue archive fallback also found nothing verifiable: stays honestly unresolved.
      expect(result.results[0].reason).toBe("cover-no-verified-photo");
    },
    (async (url: unknown) =>
      String(url).includes("/w/api.php")
        ? commons()
        : new Response(jpg, { headers: { "content-type": "image/jpeg" } })) as typeof fetch,
  );
});
test("concert without performer metadata resolves only its complete exact musical title", async () => {
  const event = {
    id: "event-1",
    is_published: true,
    image_url: null,
    artists: [],
    category: "concert",
    name: "The Real Artist",
  };
  const fixture = database([{ id: "job-1", kind: "agenda", entity_id: "event-1", attempts: 1 }], {
    agenda_events: [event],
    cover_jobs: [{ id: "job-1" }],
  });
  await context(
    async () => {
      const result = await repairCovers(fixture.db);
      expect(result.results[0].status).toBe("ready");
      expect(event.image_url).toContain("/api/public/covers/");
      const change = fixture.updates.find((u) => u.table === "agenda_events")!.patch;
      expect(change.image_alt).toContain("no corresponde al evento");
      expect(change.image_credit).toBe("Fixture photographer");
    },
    (async (raw: unknown) => {
      const url = new URL(String(raw));
      if (url.searchParams.get("action") === "wbsearchentities")
        return Response.json({ search: [{ id: "Q123", label: "The Real Artist" }] });
      if (url.searchParams.get("action") === "wbgetentities")
        return Response.json({
          entities: {
            Q123: {
              id: "Q123",
              labels: { es: { value: "The Real Artist" } },
              claims: {
                P31: [{ mainsnak: { datavalue: { value: { id: "Q215380" } } } }],
                P18: [{ mainsnak: { datavalue: { value: "Artist.jpg" } } }],
              },
            },
          },
        });
      if (url.hostname === "commons.wikimedia.org") return commons("Artist.jpg", "The Real Artist");
      return new Response(jpg, { headers: { "content-type": "image/jpeg" } });
    }) as typeof fetch,
  );
});
