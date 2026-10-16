import { describe, expect, test } from "bun:test";
import { parseNewsImport, importDraftRow, MAX_IMPORT_BYTES } from "../src/lib/news-import";
const article = {
  story_key: "artista|2026-10-15|anuncio",
  title: "Titular de prueba interna",
  excerpt: "Resumen de prueba interna, sin publicación.",
  paragraphs: Array(3).fill("Texto interno para comprobar la importación. ".repeat(5)),
  category_slug: "celebridades",
  article_type: "external",
  is_published: false,
  sources: [
    { name: "Fuente A", url: "https://example.org/a" },
    { name: "Fuente B", url: "https://example.org/b" },
  ],
  cover: {
    url: "https://example.org/photo.jpg",
    source_url: "https://example.org/file",
    alt: "Fotografía de archivo",
    credit: "Fotógrafo",
    license: "CC BY 4.0",
    license_url: "https://creativecommons.org/licenses/by/4.0/",
  },
};
const batch = { version: 1, batch_id: "809034c1-9fe3-41e1-83f7-39345cf58e6d", articles: [article] };
describe("importación privada", () => {
  test("rechaza campos inesperados", () => {
    expect(() => parseNewsImport(JSON.stringify({ ...batch, execute: "publish" }))).toThrow();
  });
  test("rechaza duplicados normalizados y archivos grandes", () => {
    expect(() =>
      parseNewsImport(
        JSON.stringify({
          ...batch,
          articles: [article, { ...article, story_key: "ÁRTISTA|2026-10-15|anuncio" }],
        }),
      ),
    ).toThrow();
    expect(() => parseNewsImport(" ".repeat(MAX_IMPORT_BYTES + 1))).toThrow();
  });
  test("escapa contenido y conserva borrador pendiente con identidad estable", async () => {
    const parsed = parseNewsImport(JSON.stringify(batch));
    parsed.articles[0].paragraphs[0] += "<script>alert(1)</script>";
    const row = await importDraftRow(parsed.articles[0], batch.batch_id);
    expect(row.is_published).toBe(false);
    expect(row.review_status).toBe("pending");
    expect(row.content).not.toContain("<script>");
    expect(row.content).toContain("&lt;script&gt;");
    const again = await importDraftRow(
      { ...parsed.articles[0], title: "Otro titular del mismo hecho" },
      crypto.randomUUID(),
    );
    expect(row.fingerprint).toBe(again.fingerprint);
  });
  test("GitHub intake stays private even when the producer requests publication", async () => {
    const parsed = parseNewsImport(JSON.stringify({ ...batch, articles: [{ ...article, is_published: true }] }));
    const row = await importDraftRow(parsed.articles[0], parsed.batch_id);
    expect(row.is_published).toBe(false);
    expect(row.publication_mode).toBe("review");
  });
});

test("importación informa duplicados, fallos y guardados sin modificar existentes", async () => {
  const { saveImportDrafts } = await import("../src/lib/news-import.server");
  const rows: unknown[] = [];
  let lookup = 0;
  const db = {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => {
            lookup++;
            return lookup === 1
              ? { data: { id: "existing" }, error: null }
              : lookup === 2
                ? { data: null, error: { message: "DB unavailable" } }
                : { data: null, error: null };
          },
        }),
      }),
      insert: (row: unknown) => {
        rows.push(row);
        return { select: () => ({ single: async () => ({ data: { id: "new" }, error: null }) }) };
      },
    }),
  };
  const parsed = parseNewsImport(
    JSON.stringify({
      ...batch,
      articles: [
        article,
        { ...article, story_key: "otro|2026|hecho" },
        { ...article, story_key: "tercero|2026|hecho" },
      ],
    }),
  );
  const results = await saveImportDrafts(db as never, parsed);
  expect(results.map((r) => r.status)).toEqual(["duplicate", "error", "created"]);
  expect(rows).toHaveLength(1);
  expect((rows[0] as { is_published: boolean }).is_published).toBe(false);
});

test("vigencia, calidad y cupos de autopublicación", async () => {
  const { storyIsCurrent, qualityOk, quotaLeft } = await import("../src/lib/news-autopublish");
  const now = new Date("2026-10-16T12:00:00Z");
  expect(storyIsCurrent("x|2026-10-15|hecho", now)).toBe(true);
  expect(storyIsCurrent("x|2026-10-01|hecho", now)).toBe(false);
  expect(storyIsCurrent("cocina|unesco 2010|hecho", now)).toBe(false);
  expect(qualityOk(Array(7).fill("x".repeat(100)))).toBe(false);
  expect(quotaLeft(0, 0)).toBe(5);
  expect(quotaLeft(2, 0)).toBe(3);
  expect(quotaLeft(0, 48)).toBe(2);
  expect(quotaLeft(0, 50)).toBe(0);
});
