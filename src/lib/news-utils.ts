import { z } from "zod";

export const CATEGORY_SLUGS = ["certamenes", "moda", "belleza", "celebridades", "glamour", "turismo"] as const;

const imageUrlSchema = z.string().trim().min(1).max(2000).refine(
  (v) => /^https?:\/\//i.test(v) || v.startsWith("/__l5e/") || v.startsWith("/"),
  "URL de imagen inválida",
);

export const newsArticleInputSchema = z.object({
  title: z.string().trim().min(8).max(200),
  excerpt: z.string().trim().min(20).max(300),
  content: z.string().trim().min(80).max(60000),
  category_slug: z.enum(CATEGORY_SLUGS),
  cover_image_url: imageUrlSchema,
  cover_image_alt: z.string().trim().min(4).max(160),
  tags: z.array(z.string().trim().min(2).max(40)).max(6).default([]),
  is_published: z.boolean().default(true),
  author: z.string().trim().min(2).max(80).default("Redacción Glamour & Estilo"),
});

export const updateNewsArticleInputSchema = newsArticleInputSchema.extend({
  id: z.string().uuid(),
  author: z.string().trim().min(2).max(80),
});

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 90);
}

export async function sha1(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

export function toContentHtml(content: string): string {
  if (/<p|<h\d|<ul|<ol|<blockquote/.test(content)) return content;
  return content
    .split(/\n\s*\n/)
    .map((p) => `<p>${p.trim().replace(/\n/g, "<br />")}</p>`)
    .join("\n");
}

export async function assertAdmin(context: { supabase: { rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown }> }; userId: string }) {
  const { data } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (!data) throw new Error("Forbidden");
}