/**
 * Backfill de portadas únicas SIN consumo de créditos.
 *
 * Para cada artículo sin portada (o con portada vaciada por el deduplicado)
 * intenta:
 *   1) usar la portada actual si es válida y única,
 *   2) scrapear og:image del medio original (source_url),
 *   3) caer a un asset oficial todavía no usado.
 *
 * Procesa lotes pequeños por invocación para no agotar el worker.
 */
import { createFileRoute } from "@tanstack/react-router";

const BATCH = 10;

export const Route = createFileRoute("/api/public/hooks/backfill-covers")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { scrapeOgImage } = await import("@/lib/editorial/sources/og-image.server");
          const { getOfficialCoverForArticle, isArticleCoverUrlAllowed } = await import(
            "@/lib/article-images"
          );

          const { data: pending } = await supabaseAdmin
            .from("articles")
            .select("id, title, category_slug, tags, source_url, cover_image_url")
            .or("cover_image_url.is.null,cover_image_url.eq.")
            .order("published_at", { ascending: false })
            .limit(BATCH);

          const isUnique = async (url: string): Promise<boolean> => {
            const { data } = await supabaseAdmin
              .from("articles").select("id").eq("cover_image_url", url).maybeSingle();
            return !data;
          };

          const processed: Array<{ id: string; ok: boolean; src?: string }> = [];
          for (const a of pending ?? []) {
            let chosen: string | null = null;

            if (a.source_url) {
              const og = await scrapeOgImage(a.source_url);
              if (og && isArticleCoverUrlAllowed(og) && (await isUnique(og))) chosen = og;
            }

            if (!chosen) {
              const candidate = getOfficialCoverForArticle({
                title: a.title,
                category_slug: a.category_slug,
                tags: a.tags ?? [],
              });
              if (await isUnique(candidate)) chosen = candidate;
            }

            if (chosen) {
              const { error } = await supabaseAdmin
                .from("articles")
                .update({ cover_image_url: chosen })
                .eq("id", a.id);
              processed.push({ id: a.id, ok: !error, src: chosen });
            } else {
              processed.push({ id: a.id, ok: false });
            }
          }

          return new Response(
            JSON.stringify({
              batch: BATCH,
              candidates: pending?.length ?? 0,
              processed,
            }, null, 2),
            { headers: { "Content-Type": "application/json" } },
          );
        } catch (e) {
          return new Response(
            JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
            { status: 500, headers: { "Content-Type": "application/json" } },
          );
        }
      },
    },
  },
});
