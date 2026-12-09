import { parseHTML } from "linkedom";
import type { Article, BodyBlock } from "./types";

export interface LegacyArticle {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  content: string;
  cover_image_url: string | null;
  source_name: string | null;
  source_url: string | null;
  published_at: string | null;
  created_at: string;
  is_published: boolean;
  publication_mode: string;
  review_status: string | null;
}

/** Exact public archive lookup only; never infer identity from a similar title. */
export function restoreLegacyArticle(row: LegacyArticle, slug: string, now = Date.now()): Article | null {
  if (row.slug !== slug || !row.is_published || row.review_status !== "published" ||
      !["original", "authorized", "official"].includes(row.publication_mode) ||
      !row.published_at || !Number.isFinite(Date.parse(row.published_at)) ||
      Date.parse(row.published_at) > now || !row.content.trim()) return null;
  const { document } = parseHTML(`<article>${row.content}</article>`);
  document.querySelectorAll("script,style,iframe,form").forEach((node) => node.remove());
  const body: BodyBlock[] = [];
  document.querySelectorAll("p,h2,h3,blockquote,li").forEach((node) => {
    const text = node.textContent?.trim();
    if (!text) return;
    const heading = /^H[23]$/.test(node.tagName) ||
      (node.tagName === "P" && node.children.length === 1 && node.firstElementChild?.tagName === "STRONG" && node.firstElementChild.textContent?.trim() === text);
    body.push({ type: heading ? "h2" : node.tagName === "BLOCKQUOTE" ? "quote" : "p", text });
  });
  if (!body.length) return null;
  return {
    id: row.id, slug: row.slug, title: row.title, lead: row.excerpt, body,
    image_url: row.cover_image_url, category_id: null, status: "published",
    is_headline: false, impact: 0, source_name: row.source_name, source_url: row.source_url,
    published_at: row.published_at, created_at: row.created_at,
  };
}