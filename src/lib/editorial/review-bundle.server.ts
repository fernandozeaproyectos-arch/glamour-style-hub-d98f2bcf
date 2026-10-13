import { supabaseAdmin } from "@/integrations/supabase/client.server";

/** Authenticated editorial handoff; never exposes credentials or account tables. */
export async function editorialReviewBundle() {
  const { data, error } = await supabaseAdmin
    .from("articles")
    .select(
      "id,slug,title,excerpt,content,category_slug,source_name,source_url,source_type,review_reason,cover_image_url,cover_image_alt,author,tags,created_at",
    )
    .eq("is_published", false)
    .eq("review_status", "pending")
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw new Error("editorial-review-bundle-read-failed");
  return {
    workflow: "chatgpt-review",
    articles: data ?? [],
    notice:
      "Borradores para revisión: la presencia de un texto o una URL no confirma sus hechos. Verificar fuentes e imagen antes de publicar.",
  };
}
