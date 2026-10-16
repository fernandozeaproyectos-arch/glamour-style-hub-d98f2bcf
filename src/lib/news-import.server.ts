import { importDraftRow, type NewsImport } from "./news-import";
import type { supabaseAdmin } from "@/integrations/supabase/client.server";

type Article = NewsImport["articles"][number];
/** Returns the public row overrides, or a reason the article must stay in review. */
export type Verifier = (
  article: Article,
) => Promise<{ ok: true; patch: Record<string, unknown> } | { ok: false; reason: string }>;

export async function saveImportDrafts(
  db: typeof supabaseAdmin,
  batch: NewsImport,
  verify?: Verifier,
) {
  const results: {
    title: string;
    status: "created" | "published" | "duplicate" | "error";
    id?: string;
    slug?: string;
    error?: string;
  }[] = [];
  for (const article of batch.articles) {
    let row: Record<string, unknown> = await importDraftRow(article, batch.batch_id);
    // The unique fingerprint also protects against simultaneous or repeated imports.
    const { data: existing, error: lookupError } = await db
      .from("articles")
      .select("id")
      .eq("fingerprint", row.fingerprint as string)
      .maybeSingle();
    if (lookupError) {
      results.push({ title: article.title, status: "error", error: lookupError.message });
      continue;
    }
    if (existing) {
      results.push({ title: article.title, status: "duplicate", id: existing.id });
      continue;
    }
    let reviewNote: string | undefined;
    if (article.is_published && verify) {
      const check = await verify(article);
      if (check.ok) row = { ...row, ...check.patch };
      else {
        reviewNote = check.reason;
        row.review_reason = `${row.review_reason} Motivo: ${check.reason}`;
      }
    }
    const { data: saved, error } = await db
      .from("articles")
      .insert(row as never)
      .select("id, slug, is_published")
      .single();
    if (error)
      results.push({
        title: article.title,
        status: error.code === "23505" ? "duplicate" : "error",
        error: error.code === "23505" ? undefined : error.message,
      });
    else
      results.push({
        title: article.title,
        status: saved.is_published ? "published" : "created",
        id: saved.id,
        slug: saved.slug,
        error: reviewNote,
      });
  }
  return results;
}
