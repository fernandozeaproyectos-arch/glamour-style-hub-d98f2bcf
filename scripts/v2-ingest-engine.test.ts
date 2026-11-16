import { afterAll, beforeEach, expect, mock, test } from "bun:test";
let inserts: Array<Record<string, unknown>> = [];
let audits: Array<Record<string, unknown>> = [];
let publishedToday = 0;
let insertError: { code: string; message: string } | null = null;
let countError: { code: string } | null = null;
const categories = [
  "moda",
  "belleza",
  "celebridades",
  "miss-universo",
  "gastronomia",
  "turismo",
].map((slug, i) => ({ id: String(i), slug }));
const headlines = [
  "Vestidos de moda en una nueva colección",
  "Maquillaje y perfumes para la nueva temporada",
  "La actriz mexicana presenta su nueva película",
  "Miss Universo México anuncia una nueva edición",
  "Un restaurante presenta las recetas de su chef",
  "Un hotel prepara escapadas de turismo",
];
const material = (n: number) =>
  `La noticia número ${n} presenta novedades durante la conferencia de la organización en la ciudad. La presentación reúne a profesionales de distintos sectores que explicaron los detalles del proyecto. Los responsables compartieron información adicional sobre las actividades previstas para el próximo mes. La programación incluye encuentros abiertos al público en diferentes espacios de la ciudad. El equipo explicó que los horarios y las condiciones de acceso se consultan en la página oficial. Las personas interesadas pueden consultar el calendario completo antes de preparar su visita. El anuncio también detalla las fechas de las actividades y las instituciones participantes.`;
const rss = `<rss><channel>${headlines
  .flatMap((title, i) =>
    [0, 1, 2].map((k) => {
      const n = i * 3 + k;
      return `<item><title>${title} ${k}</title><link>https://fixture.example/story-${n}</link><pubDate>${new Date(Date.now() - 24 * 3600000).toUTCString()}</pubDate><description><![CDATA[${material(n)}]]></description><enclosure url="https://fixture.example/photo.jpg" type="image/jpeg"/></item>`;
    }),
  )
  .join("")}</channel></rss>`;
const db = {
  from: (table: string) => {
    let columns = "";
    let head = false;
    let payload: Record<string, unknown> | undefined;
    const q = {
      select: (c: string, opts?: { head?: boolean }) => {
        columns = c;
        head = !!opts?.head;
        return q;
      },
      eq: () => q,
      gte: () => q,
      order: () => q,
      limit: () => q,
      upsert: (p: Record<string, unknown>) => {
        payload = p;
        return q;
      },
      update: () => q,
      insert: (p: Record<string, unknown>) => {
        payload = p;
        return q;
      },
      then: (resolve: (v: unknown) => unknown) => {
        if (table === "ge_articles" && head)
          return Promise.resolve(resolve({ count: publishedToday, error: countError }));
        if (table === "ge_articles" && payload) {
          if (insertError) return Promise.resolve(resolve({ data: null, error: insertError }));
          inserts.push(payload);
          return Promise.resolve(resolve({ data: [{ id: String(inserts.length) }], error: null }));
        }
        if (table === "ge_articles") return Promise.resolve(resolve({ data: [], error: null }));
        if (table === "ge_categories")
          return Promise.resolve(resolve({ data: categories, error: null }));
        if (table === "ge_feeds")
          return Promise.resolve(
            resolve({
              data:
                columns === "*"
                  ? [
                      {
                        id: "feed",
                        name: "Prueba",
                        url: "https://fixture.example/feed.xml",
                        active: true,
                      },
                    ]
                  : [],
              error: null,
            }),
          );
        if (table === "ge_ingest_runs" && payload) audits.push(payload);
        return Promise.resolve(resolve({ data: [], error: null }));
      },
    };
    return q;
  },
};
mock.module("../src/lib/v2/db.server", () => ({ dbWrite: async () => db }));
const { runIngestion } = await import("../src/lib/v2/ingest/engine");
const originalFetch = globalThis.fetch;
let fetchCount = 0;
beforeEach(() => {
  inserts = [];
  audits = [];
  publishedToday = 0;
  insertError = null;
  countError = null;
  fetchCount = 0;
  globalThis.fetch = Object.assign(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      fetchCount++;
      const url = String(input);
      if (init?.method === "HEAD")
        return new Response(null, { headers: { "content-type": "image/jpeg" } });
      if (url.endsWith("feed.xml"))
        return new Response(rss, { headers: { "content-type": "application/rss+xml" } });
      return new Response("<html></html>", { headers: { "content-type": "text/html" } });
    },
    { preconnect: originalFetch.preconnect },
  ) as typeof fetch;
});
afterAll(() => {
  globalThis.fetch = originalFetch;
});
test("actual ingestion publishes at most five and ranks celebrity news first", async () => {
  const startedAt = Date.now();
  const result = await runIngestion();
  expect(result.generated).toBe(5);
  expect(inserts.length).toBe(5);
  for (const article of inserts) {
    expect(Date.parse(String(article.published_at))).toBeGreaterThanOrEqual(startedAt);
    expect(Date.parse(String(article.published_at))).toBeLessThanOrEqual(Date.now());
  }
  expect(inserts[0].category_id).toBe("2"); // Celebrity news is ranked ahead of generic fashion/beauty.
  expect(audits[0].generated).toBe(5);
});
test("publishing continues past fifty and on later editions", async () => {
  publishedToday = 50;
  expect((await runIngestion()).generated).toBe(5);
  expect(inserts.length).toBe(5);
});
test("large daily totals do not skip RSS requests", async () => {
  publishedToday = 1000;
  expect((await runIngestion()).generated).toBe(5);
  expect(fetchCount).toBeGreaterThan(0);
});
test("atomic database quota rejection is recorded as quota, never a successful insert", async () => {
  insertError = { code: "23514", message: "GE_PUBLICATION_LIMIT" };
  const result = await runIngestion();
  expect(result.generated).toBe(0);
  expect(result.errors[0]).toContain("Ritmo");
  expect(inserts).toHaveLength(0);
});
test("obsolete daily counter no longer blocks RSS; atomic window enforcement remains at the database", async () => {
  countError = { code: "unavailable" };
  expect((await runIngestion()).generated).toBe(5);
});
test("interface-only RSS is counted as missing content; ingestion remains callable", async () => {
  const cleanFetch = globalThis.fetch;
  globalThis.fetch = Object.assign(async (input: RequestInfo | URL, init?: RequestInit) => {
    if (String(input).endsWith('feed.xml')) {
      return new Response(rss.replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, '<![CDATA[Cerrar Bienvenido, has creado tu cuenta en EL TIEMPO. Conoce y personaliza tu perfil. Verificar correo {email} para activar tu cuenta.]]>'), {headers:{'content-type':'application/rss+xml'}});
    }
    return cleanFetch(input, init);
  }, {preconnect: originalFetch.preconnect}) as typeof fetch;
  const blocked = await runIngestion();
  expect(blocked.generated).toBe(0);
  expect(blocked.skippedNoBody).toBeGreaterThan(0);
  expect(blocked.skippedDupes).toBe(0);
  expect(inserts).toHaveLength(0);
  globalThis.fetch = cleanFetch;
  expect((await runIngestion()).generated).toBe(5);
});
