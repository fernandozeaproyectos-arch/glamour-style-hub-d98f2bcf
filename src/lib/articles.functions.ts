import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { getRenderableArticleImage } from "@/lib/article-images";
import { topics } from "@/data/topics";

const ARTICLE_CARD_FIELDS =
  "id, slug, title, excerpt, cover_image_url, cover_image_alt, category_slug, published_at, reading_minutes, author";

function normalizeArticleCover<
  T extends {
    title: string;
    category_slug?: string | null;
    tags?: string[] | null;
    cover_image_url?: string | null;
    cover_image_alt?: string | null;
  },
>(article: T): T {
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
    }),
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
    z.object({ category: z.string().min(1).max(50) }).parse(d),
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
  .inputValidator((d: { slug: string }) => z.object({ slug: z.string().min(1).max(200) }).parse(d))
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

    // Recirculación: hubs temáticos que cubren esta nota y fichas de las
    // personalidades mencionadas, para que la visita continúe en el sitio.
    const haystack = [article.title, article.slug, ...(article.tags ?? [])].join(" ").toLowerCase();
    const relatedTopics = topics
      .filter((t) => t.keywords.some((k) => haystack.includes(k.toLowerCase())))
      .slice(0, 3)
      .map((t) => ({ slug: t.slug, name: t.name }));

    const { data: allPersonalities } = await supabaseAdmin
      .from("personalities")
      .select("slug, name, title, cover_image_url")
      .eq("is_published", true);
    const mentioned = (allPersonalities ?? [])
      .filter((p) => haystack.includes(p.name.toLowerCase()))
      .slice(0, 3);

    return {
      article: normalizedArticle,
      related: (related ?? []).map(normalizeArticleCover),
      relatedTopics,
      personalities: mentioned,
    };
  });

/**
 * Resuelve URLs heredadas del sitio anterior (WordPress) hacia el artículo
 * o sección equivalente para poder responder con un 301 en vez de un 404.
 * Google todavía conserva impresiones en esas direcciones antiguas.
 */
const LEGACY_STOPWORDS = new Set([
  "para",
  "como",
  "sobre",
  "desde",
  "entre",
  "esta",
  "este",
  "esto",
  "estos",
  "unas",
  "unos",
  "sus",
  "los",
  "las",
  "del",
  "por",
  "con",
  "que",
  "una",
  "más",
  "mas",
  "tras",
  "sin",
  "hacia",
  "sera",
  "será",
  "fue",
  "son",
  "muy",
  "html",
  "index",
  "page",
  "post",
  "amp",
]);

export const resolveLegacyPath = createServerFn({ method: "GET" })
  .inputValidator((d: { path: string }) => z.object({ path: z.string().min(1).max(300) }).parse(d))
  .handler(async ({ data }) => {
    const slug = data.path
      .toLowerCase()
      .replace(/\.(html?|php)$/, "")
      .replace(/^\/+|\/+$/g, "")
      .trim();
    if (!slug || slug.includes("/")) return { target: null as string | null };

    // 1) Coincidencia directa: nuestros slugs son el slug original + sufijo corto.
    const { data: direct } = await supabaseAdmin
      .from("articles")
      .select("slug")
      .eq("is_published", true)
      .ilike("slug", `${slug}%`)
      .limit(1);
    if (direct?.[0]) return { target: `/articulo/${direct[0].slug}` };

    const tokens = slug
      .split(/[^a-z0-9áéíóúüñ]+/i)
      .filter((t) => t.length > 3 && !LEGACY_STOPWORDS.has(t) && !/^\d+$/.test(t));

    // 2) Coincidencia por palabras clave del slug antiguo (de más a menos estricta).
    for (const take of [4, 3, 2]) {
      const picked = tokens.slice(0, take);
      if (picked.length < Math.min(take, 2)) continue;
      let query = supabaseAdmin
        .from("articles")
        .select("slug, published_at")
        .eq("is_published", true);
      for (const token of picked) query = query.ilike("slug", `%${token}%`);
      const { data: match } = await query.order("published_at", { ascending: false }).limit(1);
      if (match?.[0]) return { target: `/articulo/${match[0].slug}` };
    }

    // 3) Hubs temáticos: certámenes y temas recurrentes tienen página estable.
    const topicHit = topics.find((t) =>
      t.keywords.some((k) => slug.includes(k.replace(/\s+/g, "-"))),
    );
    if (topicHit) return { target: `/coberturas/${topicHit.slug}` };

    // 4) Última red: si el slug antiguo menciona una sección, mandamos a la sección.
    const { data: cats } = await supabaseAdmin.from("categories").select("slug, name");
    const hit = (cats ?? []).find(
      (c) => slug.includes(c.slug) || tokens.includes(c.name.toLowerCase()),
    );
    if (hit) return { target: `/${hit.slug}` };

    return { target: null as string | null };
  });

export const searchArticles = createServerFn({ method: "GET" })
  .inputValidator((d: { q: string }) => z.object({ q: z.string().min(1).max(100) }).parse(d))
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
