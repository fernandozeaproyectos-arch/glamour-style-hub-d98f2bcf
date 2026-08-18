import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { findTopic, topics } from "@/data/topics";

const CARD_FIELDS =
  "slug, title, excerpt, cover_image_url, cover_image_alt, category_slug, published_at, reading_minutes, author";

async function articlesForKeywords(keywords: string[], limit: number) {
  const or = keywords
    .flatMap((k) => [`slug.ilike.%${k}%`, `title.ilike.%${k}%`])
    .join(",");
  const { data } = await supabaseAdmin
    .from("articles")
    .select(CARD_FIELDS)
    .eq("is_published", true)
    .or(or)
    .order("published_at", { ascending: false })
    .limit(limit);
  return data ?? [];
}

/** Fichas de personalidades relacionadas con el tema: enlaza hub y fichas. */
async function personalitiesForKeywords(keywords: string[], limit: number) {
  const or = keywords
    .flatMap((k) => [`title.ilike.%${k}%`, `subtitle.ilike.%${k}%`, `short_bio.ilike.%${k}%`])
    .join(",");
  const { data } = await supabaseAdmin
    .from("personalities")
    .select("slug, name, title, origin, cover_image_url")
    .eq("is_published", true)
    .or(or)
    .limit(limit);
  return data ?? [];
}

export const getTopic = createServerFn({ method: "GET" })
  .inputValidator((d: { topic: string }) =>
    z.object({ topic: z.string().min(1).max(60) }).parse(d)
  )
  .handler(async ({ data }) => {
    const topic = findTopic(data.topic);
    if (!topic)
      return {
        topic: null,
        articles: [] as Awaited<ReturnType<typeof articlesForKeywords>>,
        personalities: [] as Awaited<ReturnType<typeof personalitiesForKeywords>>,
      };
    const [articles, personalities] = await Promise.all([
      articlesForKeywords(topic.keywords, 40),
      personalitiesForKeywords(topic.keywords, 8),
    ]);
    return { topic, articles, personalities };
  });


export const getTopicsIndex = createServerFn({ method: "GET" }).handler(async () => {
  const rows = await Promise.all(
    topics.map(async (topic) => {
      const articles = await articlesForKeywords(topic.keywords, 3);
      return { topic, count: articles.length, latest: articles };
    })
  );
  return rows;
});
