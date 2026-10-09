import { beforeEach, afterAll, describe, expect, mock, test } from "bun:test";
import { eventDraftsFromHtml } from "../src/lib/editorial/sources/events";
import type { RegisteredSource } from "../src/lib/editorial/sources/official-sources";

const writes: Array<{ table: string; kind: string; row: Record<string, unknown> }> = [];
let duplicate = false;
let imageWorks = true;
let dbReads = 0;
let insertError = false;
let lookupError = false;
const originalFetch = globalThis.fetch;
const originalSecret = process.env.EDITORIAL_CRON_SECRET;
const originalPause = process.env.EDITORIAL_AUTOMATION_PAUSED;
const originalSources = process.env.EDITORIAL_OFFICIAL_SOURCES;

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
          return Promise.resolve({ data: [], error: null });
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
  delete process.env.EDITORIAL_CRON_SECRET;
  delete process.env.EDITORIAL_AUTOMATION_PAUSED;
  delete process.env.EDITORIAL_OFFICIAL_SOURCES;
});
afterAll(() => {
  globalThis.fetch = originalFetch;
  for (const [name, value] of Object.entries({
    EDITORIAL_CRON_SECRET: originalSecret,
    EDITORIAL_AUTOMATION_PAUSED: originalPause,
    EDITORIAL_OFFICIAL_SOURCES: originalSources,
  })) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

describe("Publicación con base y red simuladas", () => {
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
