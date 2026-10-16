import { z } from "zod";
import { CATEGORY_SLUGS, sha1, slugify } from "./news-utils";
import { normalizeStoryKey } from "./mcp/editorial-policy";

const https = z.string().trim().max(2000).url().startsWith("https://");
export const newsImportArticle = z
  .object({
    story_key: z
      .string()
      .trim()
      .min(8)
      .max(240)
      .refine((v) => normalizeStoryKey(v).length >= 8),
    title: z.string().trim().min(8).max(200),
    excerpt: z.string().trim().min(20).max(300),
    paragraphs: z.array(z.string().trim().min(20).max(10000)).min(3).max(20),
    category_slug: z.enum(CATEGORY_SLUGS),
    article_type: z.enum(["external", "profile", "ranking", "guide", "special"]),
    sources: z
      .array(z.object({ url: https, name: z.string().trim().min(2).max(200) }).strict())
      .min(2)
      .max(10),
    cover: z
      .object({
        url: https,
        source_url: https,
        alt: z.string().trim().min(4).max(160),
        credit: z.string().trim().min(2).max(300),
        license: z.string().trim().min(2).max(200),
        license_url: https,
      })
      .strict(),
    tags: z.array(z.string().trim().min(2).max(40)).max(6).default([]),
    author: z.string().trim().min(2).max(80).default("Redacción Glamour & Estilo"),
    is_published: z.literal(false),
  })
  .strict()
  .refine((a) => a.paragraphs.join(" ").length >= 400, "Texto insuficiente: mínimo 400 caracteres");
export const newsImportSchema = z
  .object({
    version: z.literal(1),
    batch_id: z.string().uuid(),
    articles: z.array(newsImportArticle).min(1).max(50),
  })
  .strict();
export type NewsImport = z.infer<typeof newsImportSchema>;
export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
export function parseNewsImport(text: string): NewsImport {
  if (new TextEncoder().encode(text).length > MAX_IMPORT_BYTES)
    throw new Error("El archivo supera 2 MB");
  const batch = newsImportSchema.parse(JSON.parse(text));
  const keys = batch.articles.map((a) => normalizeStoryKey(a.story_key));
  if (new Set(keys).size !== keys.length)
    throw new Error("Hay acontecimientos duplicados dentro del archivo");
  return batch;
}
export function escapeImportText(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
}
export async function importDraftRow(article: NewsImport["articles"][number], batchId: string) {
  const fp = await sha1(`mcp-story:${normalizeStoryKey(article.story_key)}`);
  const e = escapeImportText;
  const links = article.sources.map((s) => `<a href="${e(s.url)}">${e(s.name)}</a>`).join(" · ");
  const photo = article.cover;
  return {
    slug: `${slugify(article.title)}-${fp.slice(0, 6)}`,
    fingerprint: fp,
    title: article.title,
    excerpt: article.excerpt,
    content:
      article.paragraphs.map((p) => `<p>${e(p)}</p>`).join("\n") +
      `\n<p>Fuentes: ${links}</p>\n<p>Foto: <a href="${e(photo.source_url)}">${e(photo.credit)}</a> · <a href="${e(photo.license_url)}">${e(photo.license)}</a>.</p>`,
    category_slug: article.category_slug,
    article_type: article.article_type,
    cover_image_url: photo.url,
    cover_image_alt: photo.alt,
    source_name: "Glamour & Estilo",
    source_url: article.sources[0].url,
    author: article.author,
    tags: article.tags,
    reading_minutes: Math.max(
      2,
      Math.round(article.paragraphs.join(" ").split(/\s+/).length / 220),
    ),
    is_published: false as const,
    publication_mode: "review",
    review_status: "pending",
    review_reason: `Archivo ${batchId}: comprobar hechos, fuentes, foto y permiso antes de publicar.`,
  };
}
