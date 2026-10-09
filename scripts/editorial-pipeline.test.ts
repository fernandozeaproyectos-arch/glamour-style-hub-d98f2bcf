import { beforeEach, afterAll, describe, expect, mock, test } from "bun:test";
import { eventDraftsFromHtml } from "../src/lib/editorial/sources/events";
import type { RegisteredSource } from "../src/lib/editorial/sources/official-sources";

const writes: Array<{ table: string; kind: string; row: Record<string, unknown> }> = [];
let duplicate = false;
let imageWorks = true;
let dbReads = 0;
let insertError = false;
let lookupError = false;
let sourceHtml: string | null = null;
let schemaError = false;
const originalFetch = globalThis.fetch;
const originalSecret = process.env.EDITORIAL_CRON_SECRET;
const originalPause = process.env.EDITORIAL_AUTOMATION_PAUSED;
const originalSources = process.env.EDITORIAL_OFFICIAL_SOURCES;
const originalPublishing = process.env.EDITORIAL_PUBLISH_VERIFIED;
const originalTicketmaster = process.env.TICKETMASTER_API_KEY;

mock.module("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from(table: string) {
      const query: any = {
        kind: "read",
        row: {},
        select() {
          return query;
        },
        eq() {
          return query;
        },
        order() {
          return query;
        },
        insert(row: Record<string, unknown>) {
          query.kind = "insert";
          query.row = row;
          return query;
        },
        update(row: Record<string, unknown>) {
          query.kind = "update";
          query.row = row;
          return query;
        },
        maybeSingle() {
          dbReads++;
          return Promise.resolve({
            data: duplicate ? { id: "existing", is_published: true } : null,
            error: lookupError ? { message: "lookup failed" } : null,
          });
        },
        single() {
          return query.then((r: unknown) => r);
        },
        limit() {
          dbReads++;
          return Promise.resolve({
            data:
              table === "categories"
                ? [
                    "celebridades",
                    "certamenes",
                    "moda",
                    "belleza",
                    "glamour",
                    "turismo",
                    "gastronomia",
                  ].map((slug) => ({ slug }))
                : [],
            error:
              schemaError && table === "articles"
                ? { code: "42703", message: "Private database message" }
                : null,
          });
        },
        then(resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) {
          if (query.kind !== "read") writes.push({ table, kind: query.kind, row: query.row });
          return Promise.resolve({
            data: table === "ingestion_logs" ? { id: "test-log" } : null,
            error:
              insertError && table === "articles" ? { message: "simulated insert failure" } : null,
          }).then(resolve, reject);
        },
      };
      return query;
    },
  },
}));

// Every outgoing request is replaced. These tests cannot reach production.
globalThis.fetch = mock(async (_input: any, init?: RequestInit) => {
  if (init?.method === "HEAD" || (init?.headers && new Headers(init.headers).has("Range"))) {
    return imageWorks
      ? new Response(new Uint8Array([1, 2, 3]), { headers: { "Content-Type": "image/jpeg" } })
      : new Response("missing", { status: 404 });
  }
  if (sourceHtml && String(_input).startsWith("https://events.example.com/")) {
    return new Response(sourceHtml, { headers: { "Content-Type": "text/html" } });
  }
  return new Response("<rss><channel></channel></rss>", {
    headers: { "Content-Type": "application/xml" },
  });
}) as any;
mock.module("@/lib/editorial/image-fingerprint.server", () => ({
  fingerprintImage: async () => ({ hash: "test-image-hash", etag: null }),
}));

const { publishDrafts } = await import("../src/lib/editorial/publish.server");
const { runEditorialCycle } = await import("../src/lib/editorial/orchestrator.server");
const { editorialHook } = await import("../src/lib/editorial/hook.server");
const source: RegisteredSource = {
  name: "Fuente de prueba",
  rss: "https://events.example.com/feed",
  type: "official",
  category: "celebridades",
  imagePermission: "Permiso de prueba",
};
const makeDraft = () =>
  eventDraftsFromHtml(
    `<script type="application/ld+json">${JSON.stringify({ "@type": "MusicEvent", name: "Concierto de prueba", startDate: "2026-11-20T20:00:00-06:00", location: { name: "Recinto", address: { addressLocality: "Monterrey", addressCountry: "México" } }, image: "https://events.example.com/artist.jpg" })}</script>`,
    "https://events.example.com/event",
    source,
    new Date("2026-10-08T12:00:00Z"),
  )[0];

beforeEach(() => {
  writes.length = 0;
  duplicate = false;
  imageWorks = true;
  dbReads = 0;
  insertError = false;
  lookupError = false;
  sourceHtml = null;
  schemaError = false;
  delete process.env.EDITORIAL_CRON_SECRET;
  process.env.EDITORIAL_AUTOMATION_PAUSED = "false";
  delete process.env.EDITORIAL_OFFICIAL_SOURCES;
  delete process.env.EDITORIAL_PUBLISH_VERIFIED;
  delete process.env.TICKETMASTER_API_KEY;
});
afterAll(() => {
  globalThis.fetch = originalFetch;
  for (const [name, value] of Object.entries({
    EDITORIAL_CRON_SECRET: originalSecret,
    EDITORIAL_AUTOMATION_PAUSED: originalPause,
    EDITORIAL_OFFICIAL_SOURCES: originalSources,
    EDITORIAL_PUBLISH_VERIFIED: originalPublishing,
    TICKETMASTER_API_KEY: originalTicketmaster,
  })) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

describe("Publicación con base y red simuladas", () => {
  test("Authenticated status reports only safe configuration without reading or writing", async () => {
    process.env.EDITORIAL_CRON_SECRET = "test-secret";
    process.env.EDITORIAL_AUTOMATION_PAUSED = "true";
    const response = await editorialHook(
      new Request("https://site.example.com/api/public/hooks/editorial-cycle?status=1", {
        headers: { "x-editorial-key": "test-secret" },
      }),
      true,
    );
    const result = await response.json();
    expect(result.runtimeVersion).toBe("pilot-config-v2");
    expect(result.pauseState).toBe("true");
    expect(result.paused).toBe(true);
    expect(JSON.stringify(result)).not.toContain("test-secret");
    expect(dbReads).toBe(0);
    expect(writes).toHaveLength(0);
  });
  test("Missing or invalid pause configuration never allows a writing cycle", async () => {
    for (const value of [undefined, "FALSE", " false ", ""]) {
      if (value === undefined) delete process.env.EDITORIAL_AUTOMATION_PAUSED;
      else process.env.EDITORIAL_AUTOMATION_PAUSED = value;
      expect((await runEditorialCycle({ pilot: true })).paused).toBe(true);
    }
    expect(dbReads).toBe(0);
    expect(writes).toHaveLength(0);
  });
  test("Missing article schema blocks all writes and dry-run reports safe metadata", async () => {
    schemaError = true;
    const result = await runEditorialCycle({ dryRun: true });
    expect(result.blocked).toBe(true);
    expect(result.database.articleSchemaReadable).toBe(false);
    expect(result.database.errorCodes).toEqual(["42703"]);
    expect(JSON.stringify(result)).not.toContain("Private database message");
    await expect(runEditorialCycle()).rejects.toThrow("database-preflight");
    expect(writes).toHaveLength(0);
  });
  test("Official page collection stores original event notes privately by default", async () => {
    sourceHtml = `<script type="application/ld+json">${JSON.stringify({ "@type": "MusicEvent", name: "Presentación confirmada", startDate: new Date(Date.now() + 30 * 86400000).toISOString().replace(/\.\d{3}Z$/, "Z"), location: { name: "Recinto oficial", address: { addressLocality: "Ciudad de México", addressCountry: "México" } }, image: "https://events.example.com/photo.jpg", description: "Descripción del organizador que no debe copiarse" })}</script>`;
    process.env.EDITORIAL_OFFICIAL_SOURCES = JSON.stringify([
      { ...source, eventOnly: true, eventPages: ["https://events.example.com/event"] },
    ]);
    const result = await runEditorialCycle();
    expect(result.draftsOnly).toBe(true);
    expect(result.published).toBe(0);
    const articleWrites = writes.filter((w) => w.table === "articles");
    expect(articleWrites.length).toBeGreaterThan(0);
    expect(articleWrites.every((w) => w.row.is_published === false)).toBe(true);
    const event = articleWrites.find((w) =>
      String(w.row.title).includes("Presentación confirmada"),
    )!;
    expect(event.row.author).toBe("Glamour & Estilo");
    expect(event.row.content).not.toContain("Descripción del organizador");
    expect(event.row.source_url).toBe("https://events.example.com/event");
  });
  test("Authenticated pilot writes at most one event and stays private even with publishing enabled", async () => {
    const events = ["Evento uno", "Evento dos", "Evento tres"].map((name) => ({
      "@type": "MusicEvent",
      name,
      startDate: new Date(Date.now() + 30 * 86400000).toISOString().replace(/\.\d{3}Z$/, "Z"),
      location: {
        name: "Recinto oficial",
        address: { addressLocality: "Ciudad de México", addressCountry: "MX" },
      },
    }));
    sourceHtml = `<script type="application/ld+json">${JSON.stringify(events)}</script>`;
    process.env.EDITORIAL_OFFICIAL_SOURCES = JSON.stringify([
      { ...source, eventOnly: true, eventPages: ["https://events.example.com/event"] },
    ]);
    process.env.EDITORIAL_CRON_SECRET = "test-secret";
    process.env.EDITORIAL_PUBLISH_VERIFIED = "true";
    const response = await editorialHook(
      new Request("https://site.example.com/api/public/hooks/editorial-cycle?pilot=1", {
        method: "POST",
        headers: { "x-editorial-key": "test-secret" },
      }),
      false,
    );
    const result = await response.json();
    expect(response.status).toBe(200);
    expect(result.pilot).toBe(true);
    expect(result.inserted).toBe(1);
    expect(result.published).toBe(0);
    expect(result.queued).toBe(1);
    const articles = writes.filter((w) => w.table === "articles");
    expect(articles).toHaveLength(1);
    expect(articles[0].row.is_published).toBe(false);
  });
  test("Pilot cannot bypass pause or fall back to unverified candidates", async () => {
    process.env.EDITORIAL_AUTOMATION_PAUSED = "true";
    expect((await runEditorialCycle({ pilot: true })).inserted).toBe(0);
    expect(dbReads).toBe(0);
    process.env.EDITORIAL_AUTOMATION_PAUSED = "false";
    const result = await runEditorialCycle({ pilot: true });
    expect(result.blocked).toBe(true);
    expect(writes).toHaveLength(0);
  });
  test("Draft pilot queues even verified content and never publishes", async () => {
    const result = await publishDrafts([makeDraft()], { draftsOnly: true });
    expect(result.inserted).toBe(1);
    expect(result.published).toBe(0);
    expect(result.queued).toBe(1);
    const article = writes.find((w) => w.table === "articles")!.row;
    expect(article.is_published).toBe(false);
    expect(article.review_status).toBe("pending");
    expect(article.content).toBe(makeDraft().contentHtml);
  });
  test("Persiste evento verificado como público con cuerpo completo y firma del medio", async () => {
    const draft = makeDraft();
    const result = await publishDrafts([draft]);
    expect(result.published).toBe(1);
    expect(result.queued).toBe(0);
    expect(writes[0].row.is_published).toBe(true);
    expect(writes[0].row.content).toBe(draft.contentHtml);
    expect(writes[0].row.author).toBe("Glamour & Estilo");
  });
  test("Falta de permiso produce un borrador privado sin procesar imágenes", async () => {
    const result = await publishDrafts([{ ...makeDraft(), imagePermission: undefined }]);
    expect(result.queued).toBe(1);
    expect(result.published).toBe(0);
    expect(writes[0].row.is_published).toBe(false);
    expect(writes[0].row.review_status).toBe("pending");
    expect(writes[0].row.cover_image_url).toBeNull();
  });
  test("Duplicados no se insertan ni se actualizan", async () => {
    duplicate = true;
    expect((await publishDrafts([makeDraft()])).inserted).toBe(0);
    expect(writes).toHaveLength(0);
  });
  test("Una imagen rota no se sustituye por otra sin permiso", async () => {
    imageWorks = false;
    expect((await publishDrafts([makeDraft()])).published).toBe(0);
    expect(writes).toHaveLength(0);
  });
  test("Errores de inserción se informan como fallos, sin publicaciones ficticias", async () => {
    insertError = true;
    const result = await publishDrafts([makeDraft()]);
    expect(result.published).toBe(0);
    expect(result.reasons[0]).toContain("insert:");
  });
  test("Si la deduplicación falla, no intenta escribir sin comprobar duplicados", async () => {
    lookupError = true;
    const result = await publishDrafts([makeDraft()]);
    expect(result.published).toBe(0);
    expect(result.reasons[0]).toContain("dedup:");
    expect(writes).toHaveLength(0);
  });
  test("Dry run no escribe artículos ni registros", async () => {
    const result = await runEditorialCycle({ dryRun: true });
    expect(result.dryRun).toBe(true);
    expect(writes).toHaveLength(0);
  });
  test("La pausa de emergencia no lee ni escribe la base", async () => {
    process.env.EDITORIAL_AUTOMATION_PAUSED = "true";
    expect((await runEditorialCycle()).paused).toBe(true);
    expect(writes).toHaveLength(0);
    expect(dbReads).toBe(0);
  });
  test("Inspección autenticada permite leer con la pausa activa sin escribir", async () => {
    process.env.EDITORIAL_AUTOMATION_PAUSED = "true";
    process.env.EDITORIAL_CRON_SECRET = "test-only-secret";
    const response = await editorialHook(
      new Request("https://example.com/api/public/hooks/editorial-cycle?inspect=1", {
        headers: { "x-editorial-key": "test-only-secret" },
      }),
      true,
    );
    const result = await response.json();
    expect(response.status).toBe(200);
    expect(result.paused).toBe(true);
    expect(result.dryRun).toBe(true);
    expect(Array.isArray(result.candidates)).toBe(true);
    expect(dbReads).toBeGreaterThan(0);
    expect(writes).toHaveLength(0);
  });
  test("POST no puede saltarse la pausa con inspect=1", async () => {
    process.env.EDITORIAL_AUTOMATION_PAUSED = "true";
    process.env.EDITORIAL_CRON_SECRET = "test-only-secret";
    const response = await editorialHook(
      new Request("https://example.com/api/public/hooks/editorial-cycle?inspect=1", {
        method: "POST",
        headers: { "x-editorial-key": "test-only-secret" },
      }),
      false,
    );
    expect((await response.json()).paused).toBe(true);
    expect(dbReads).toBe(0);
    expect(writes).toHaveLength(0);
  });
  test("Configuración inválida falla antes de cualquier escritura", async () => {
    process.env.EDITORIAL_OFFICIAL_SOURCES = "invalid-json";
    await expect(runEditorialCycle()).rejects.toThrow();
    expect(writes).toHaveLength(0);
  });
  test("Hook sin configurar o sin autenticación no inicia el ciclo", async () => {
    const request = new Request("https://example.com/api/public/hooks/editorial-cycle");
    expect((await editorialHook(request, false)).status).toBe(503);
    process.env.EDITORIAL_CRON_SECRET = "test-only-secret";
    expect((await editorialHook(request, false)).status).toBe(401);
    expect(writes).toHaveLength(0);
    expect(dbReads).toBe(0);
  });
  test("GET autenticado hace exclusivamente dry run", async () => {
    process.env.EDITORIAL_CRON_SECRET = "test-only-secret";
    const response = await editorialHook(
      new Request("https://example.com/api/public/hooks/editorial-cycle", {
        headers: { "x-editorial-key": "test-only-secret" },
      }),
      true,
    );
    expect(response.status).toBe(200);
    expect((await response.json()).dryRun).toBe(true);
    expect(writes).toHaveLength(0);
  });
});
