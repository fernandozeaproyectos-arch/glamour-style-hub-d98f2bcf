import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { getRenderableArticleImage } from "@/lib/article-images";

const ARTICLE_CARD_FIELDS = "slug, title, excerpt, cover_image_url, cover_image_alt, category_slug, published_at, reading_minutes, author";

function normalizeArticleCover<T extends { title: string; category_slug?: string | null; tags?: string[] | null; cover_image_url?: string | null; cover_image_alt?: string | null }>(article: T): T {
  const cover = getRenderableArticleImage(article);
  return {
    ...article,
    cover_image_url: cover,
    cover_image_alt: article.cover_image_alt || article.title,
  };
}

export const getHomeArticles = createServerFn({ method: "GET" }).handler(async () => {
  // Top 6 for the hero slider — visual carousel requires a real cover image.
  const { data: slider } = await supabaseAdmin
    .from("articles")
    .select(ARTICLE_CARD_FIELDS)
    .eq("is_published", true)
    .neq("cover_image_url", "")
    .order("published_at", { ascending: false })
    .limit(6);

  const { data: categories } = await supabaseAdmin
    .from("categories")
    .select("slug, name, description, sort_order")
    .order("sort_order", { ascending: true });

  // Per category, fetch latest 4 articles in parallel
  const sliderIds = new Set((slider ?? []).map((a) => a.slug));
  const perCategory = await Promise.all(
    (categories ?? []).map(async (cat) => {
      const { data } = await supabaseAdmin
        .from("articles")
        .select(ARTICLE_CARD_FIELDS)
        .eq("category_slug", cat.slug)
        .eq("is_published", true)
        .order("published_at", { ascending: false })
        .limit(6);
      // Avoid showing articles already in the slider
      const articles = (data ?? []).filter((a) => !sliderIds.has(a.slug)).slice(0, 4);
      return { category: cat, articles };
    })
  );

  return {
    slider: (slider ?? []).map(normalizeArticleCover),
    sections: perCategory
      .map((s) => ({ ...s, articles: s.articles.map(normalizeArticleCover) }))
      .filter((s) => s.articles.length > 0),
  };
});

export const getArticlesByCategory = createServerFn({ method: "GET" })
  .inputValidator((d: { category: string }) =>
    z.object({ category: z.string().min(1).max(50) }).parse(d)
  )
  .handler(async ({ data }) => {
    const { data: category } = await supabaseAdmin
      .from("categories")
      .select("slug, name, description")
      .eq("slug", data.category)
      .maybeSingle();

    if (!category) return { category: null, articles: [] };

    const { data: articles } = await supabaseAdmin
      .from("articles")
      .select(ARTICLE_CARD_FIELDS)
      .eq("category_slug", data.category)
      .eq("is_published", true)
      .order("published_at", { ascending: false })
      .limit(36);

    return { category, articles: (articles ?? []).map(normalizeArticleCover) };
  });

export const getArticleBySlug = createServerFn({ method: "GET" })
  .inputValidator((d: { slug: string }) =>
    z.object({ slug: z.string().min(1).max(200) }).parse(d)
  )
  .handler(async ({ data }) => {
    const { data: article } = await supabaseAdmin
      .from("articles")
      .select("*")
      .eq("slug", data.slug)
      .eq("is_published", true)
      .maybeSingle();

    if (!article) return { article: null, related: [] };
    const normalizedArticle = normalizeArticleCover(article);

    // Increment views (fire & forget)
    await supabaseAdmin
      .from("articles")
      .update({ views_count: (article.views_count ?? 0) + 1 })
      .eq("id", article.id);

    const { data: related } = await supabaseAdmin
      .from("articles")
      .select(ARTICLE_CARD_FIELDS)
      .eq("category_slug", article.category_slug)
      .eq("is_published", true)
      .neq("id", article.id)
      .order("published_at", { ascending: false })
      .limit(4);

    return { article: normalizedArticle, related: (related ?? []).map(normalizeArticleCover) };
  });

export const searchArticles = createServerFn({ method: "GET" })
  .inputValidator((d: { q: string }) =>
    z.object({ q: z.string().min(1).max(100) }).parse(d)
  )
  .handler(async ({ data }) => {
    const term = data.q.trim();
    if (!term) return { results: [] };
    const { data: results } = await supabaseAdmin
      .from("articles")
      .select(ARTICLE_CARD_FIELDS)
      .eq("is_published", true)
      .or(`title.ilike.%${term}%,excerpt.ilike.%${term}%`)
      .order("published_at", { ascending: false })
      .limit(40);
    return { results: (results ?? []).map(normalizeArticleCover) };
  });
