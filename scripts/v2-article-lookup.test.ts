import { beforeEach, expect, mock, test } from "bun:test";

const slug = "maestros-joyeros-el-nuevo-lujo-se-disena-a-la-medida-4b49a4";
let row: Record<string, unknown> | null;
let tables: string[];
mock.module("../src/lib/v2/db.server", () => ({
  dbRead: () => ({ from: (table: string) => {
    tables.push(table);
    const filters: Array<(r: Record<string, unknown>) => boolean> = [];
    const q = {
      select: () => q,
      eq: (key: string, value: unknown) => { filters.push(r => r[key] === value); return q; },
      lte: (key: string, value: string) => { filters.push(r => typeof r[key] === "string" && Date.parse(r[key] as string) <= Date.parse(value)); return q; },
      limit: () => q,
      maybeSingle: async () => ({ data: row && filters.every(f => f(row!)) ? row : null, error: null }),
    };
    return q;
  } }),
}));
const { getArticleBySlug } = await import("../src/lib/v2/data");
beforeEach(() => {
  tables = [];
  row = { id: "d9ebf696-325f-4a8b-a0b5-1b36dc6f8324", slug, status: "published", published_at: "2026-09-01T05:20:17.360Z" };
});
test("exact published v2 identity resolves without archive access", async () => {
  expect((await getArticleBySlug(slug))?.id).toBe(row!['id'] as string);
  expect(tables).toEqual(["ge_articles"]);
});
for (const status of ["draft", "archived"]) test(`${status} never falls back to the archive`, async () => {
  row!['status'] = status;
  expect(await getArticleBySlug(slug)).toBeNull();
  expect(tables).toEqual(["ge_articles"]);
});
test("unknown and similar slugs never resolve", async () => {
  expect(await getArticleBySlug(slug.slice(0, -7))).toBeNull();
  row = null;
  expect(await getArticleBySlug("unknown-slug")).toBeNull();
  expect(tables).toEqual(["ge_articles", "ge_articles"]);
});
test("future articles remain private", async () => {
  row!['published_at'] = "2099-01-01T00:00:00Z";
  expect(await getArticleBySlug(slug)).toBeNull();
});
