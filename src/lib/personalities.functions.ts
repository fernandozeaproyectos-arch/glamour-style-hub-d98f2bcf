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
    if (!personality) return { personality: null, others: [] };
    const { data: others } = await supabaseAdmin
      .from("personalities")
      .select(CARD_FIELDS)
      .eq("is_published", true)
      .neq("id", personality.id)
      .order("sort_order", { ascending: true })
      .limit(3);
    return { personality, others: others ?? [] };
  });
