import { supabaseAdmin } from "@/integrations/supabase/client.server";

/** Read-only check of the exact columns the publisher needs, before any writes. */
export async function checkEditorialDatabase(requiredCategories: string[]) {
  const [articles, categories] = await Promise.all([
    supabaseAdmin
      .from("articles")
      .select(
        "id,slug,title,excerpt,content,author,category_slug,source_name,source_url,source_type,publication_mode,review_status,review_reason,is_published,published_at,fingerprint,article_type,cover_image_url,cover_image_alt,cover_image_hash,cover_image_etag,tags,reading_minutes",
      )
      .limit(1),
    supabaseAdmin.from("categories").select("slug").limit(100),
  ]);
  const available = new Set((categories.data ?? []).map((category) => category.slug));
  const missingCategories = [...new Set(requiredCategories)].filter(
    (category) => !available.has(category),
  );
  return {
    ready: !articles.error && !categories.error && missingCategories.length === 0,
    articleSchemaReadable: !articles.error,
    categoryTableReadable: !categories.error,
    missingCategories,
    // Codes only: never return rows, database messages or credentials.
    errorCodes: [articles.error?.code, categories.error?.code].filter(Boolean),
  };
}
