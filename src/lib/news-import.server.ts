import { importDraftRow, type NewsImport } from "./news-import";
import type { supabaseAdmin } from "@/integrations/supabase/client.server";

export async function saveImportDrafts(db: typeof supabaseAdmin, batch: NewsImport) {
  const results: {
    title: string;
    status: "created" | "duplicate" | "error";
    id?: string;
    error?: string;
  }[] = [];
  for (const article of batch.articles) {
    const row = await importDraftRow(article, batch.batch_id);
    // The unique fingerprint also protects against simultaneous or repeated imports.
    const { data: existing, error: lookupError } = await db
      .from("articles")
      .select("id")
      .eq("fingerprint", row.fingerprint)
      .maybeSingle();
    if (lookupError) {
      results.push({ title: article.title, status: "error", error: lookupError.message });
      continue;
    }
    if (existing) {
      results.push({ title: article.title, status: "duplicate", id: existing.id });
      continue;
    }
    const { data: saved, error } = await db.from("articles").insert(row).select("id").single();
    if (error)
      results.push({
        title: article.title,
        status: error.code === "23505" ? "duplicate" : "error",
        error: error.code === "23505" ? undefined : error.message,
      });
    else results.push({ title: article.title, status: "created", id: saved.id });
  }
  return results;
}
