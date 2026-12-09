import { expect, test } from "bun:test";
import { restoreLegacyArticle, type LegacyArticle } from "../src/lib/v2/legacy-articles";

const slug = "maestros-joyeros-el-nuevo-lujo-se-disena-a-la-medida-4b49a4";
const row: LegacyArticle = {
  id: "d9ebf696-325f-4a8b-a0b5-1b36dc6f8324", slug,
  title: "Maestros Joyeros: el nuevo lujo se diseña a la medida",
  excerpt: null, content: "<p>Durante mucho tiempo, hablar de lujo significaba hablar de exclusividad.</p>",
  cover_image_url: null, source_name: "Glamour & Estilo", source_url: null,
  published_at: "2026-09-01T05:20:17.360Z", created_at: "2026-09-01T05:20:17.480Z",
  is_published: true, publication_mode: "original", review_status: "published",
};
test("recovers the exact published Maestros Joyeros identity and original date", () => {
  const article = restoreLegacyArticle(row, slug);
  expect(article?.id).toBe("d9ebf696-325f-4a8b-a0b5-1b36dc6f8324");
  expect(article?.published_at).toBe("2026-09-01T05:20:17.360Z");
  expect(article?.body[0]).toEqual({ type: "p", text: "Durante mucho tiempo, hablar de lujo significaba hablar de exclusividad." });
});
test("unknown or merely similar slugs never resolve", () => {
  expect(restoreLegacyArticle(row, "maestros-joyeros-el-nuevo-lujo-se-disena-a-la-medida")).toBeNull();
});
test("unpublished articles never resolve", () => {
  expect(restoreLegacyArticle({ ...row, is_published: false }, slug)).toBeNull();
});
test("drafts in review never resolve", () => {
  expect(restoreLegacyArticle({ ...row, review_status: "pending" }, slug)).toBeNull();
});
test("external review content never resolves", () => {
  expect(restoreLegacyArticle({ ...row, publication_mode: "review" }, slug)).toBeNull();
});
test("future publications never resolve", () => {
  expect(restoreLegacyArticle(row, slug, Date.parse("2026-08-31T00:00:00Z"))).toBeNull();
});
test("empty bodies are never invented", () => {
  expect(restoreLegacyArticle({ ...row, content: "<p></p>" }, slug)).toBeNull();
});