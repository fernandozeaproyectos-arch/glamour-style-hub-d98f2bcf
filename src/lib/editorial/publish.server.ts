/**
 * Quality gate único + INSERT en `articles`.
 *
 * Reglas:
 * - rechazar contenido < 400 caracteres de texto plano
 * - rechazar fingerprint duplicado
 * - rechazar drafts sin imagen
 * Nada más. Sin stopwords, sin dedup por imagen, sin scraping post-hoc.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { DraftArticle, PublishResult } from "./types";

function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 90);
}

async function sha1(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

export async function publishDrafts(drafts: DraftArticle[]): Promise<PublishResult> {
  let inserted = 0;
  let skipped = 0;
  const reasons: string[] = [];

  for (const d of drafts) {
    try {
      const plain = stripHtml(d.contentHtml);
      if (plain.length < 400) {
        skipped++;
        reasons.push(`short:${plain.length}c:${d.title.slice(0, 40)}`);
        continue;
      }
      if (!d.coverImageUrl) {
        skipped++;
        reasons.push(`no-image:${d.title.slice(0, 40)}`);
        continue;
      }
      const fp = await sha1(d.fingerprintInput);
      const { data: existing } = await supabaseAdmin
        .from("articles").select("id").eq("fingerprint", fp).maybeSingle();
      if (existing) { skipped++; continue; }

      const slug = `${slugify(d.title)}-${fp.slice(0, 6)}`;
      const wordCount = plain.split(/\s+/).length;
      const readingMinutes = Math.max(2, Math.round(wordCount / 220));

      const { error } = await supabaseAdmin.from("articles").insert({
        slug,
        title: d.title.slice(0, 200),
        excerpt: d.excerpt.slice(0, 300) || d.title,
        content: d.contentHtml,
        cover_image_url: d.coverImageUrl,
        cover_image_alt: d.coverImageAlt || d.title,
        category_slug: d.categorySlug,
        source_name: d.sourceName,
        source_url: d.sourceUrl,
        tags: d.tags.slice(0, 6),
        reading_minutes: readingMinutes,
        fingerprint: fp,
        article_type: d.type,
        published_at: d.publishedAt ?? new Date().toISOString(),
      });
      if (error) { skipped++; reasons.push(`insert:${error.message}`); continue; }
      inserted++;
    } catch (e) {
      skipped++;
      reasons.push(String(e).slice(0, 160));
    }
  }
  return { inserted, skipped, reasons };
}
