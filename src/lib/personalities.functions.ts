import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const CARD_FIELDS = "slug, name, title, subtitle, origin, short_bio, cover_image_url, sort_order, published_at";

export const getPersonalities = createServerFn({ method: "GET" }).handler(async () => {
  const { data } = await supabaseAdmin
    .from("personalities")
    .select(CARD_FIELDS)
    .eq("is_published", true)
    .order("sort_order", { ascending: true })
    .order("published_at", { ascending: false });
  return { personalities: data ?? [] };
});

export const getPersonalityBySlug = createServerFn({ method: "GET" })
  .inputValidator((d: { slug: string }) =>
    z.object({ slug: z.string().min(1).max(120).regex(/^[a-z0-9-]+$/) }).parse(d)
  )
  .handler(async ({ data }) => {
    const { data: personality } = await supabaseAdmin
      .from("personalities")
      .select("*")
      .eq("slug", data.slug)
      .eq("is_published", true)
      .maybeSingle();
    if (!personality) return { personality: null, others: [], news: [] };
    const { data: others } = await supabaseAdmin
      .from("personalities")
      .select(CARD_FIELDS)
      .eq("is_published", true)
      .neq("id", personality.id)
      .order("sort_order", { ascending: true })
      .limit(3);
    // Notas publicadas donde aparece esta personalidad: enlaza la ficha con la
    // cobertura y refuerza las búsquedas por nombre propio.
    const nameSlug = personality.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-");
    const { data: news } = await supabaseAdmin
      .from("articles")
      .select("slug, title, excerpt, cover_image_url, cover_image_alt, category_slug, published_at, reading_minutes, author")
      .eq("is_published", true)
      .or(`title.ilike.%${personality.name}%,slug.ilike.%${nameSlug}%`)
      .order("published_at", { ascending: false })
      .limit(6);
    return { personality, others: others ?? [], news: news ?? [] };

  });
