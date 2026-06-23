/**
 * Backfill de portadas únicas.
 *
 * Recorre artículos sin portada (o con portada vaciada por el deduplicado)
 * y les genera una imagen original mediante Lovable AI. Procesa lotes
 * pequeños por invocación para no agotar el tiempo del worker.
 */
import { createFileRoute } from "@tanstack/react-router";

const BATCH = 6;

export const Route = createFileRoute("/api/public/hooks/backfill-covers")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { generateUniqueArticleCover } = await import(
            "@/lib/editorial/cover-generator.server"
          );

          const { data: pending } = await supabaseAdmin
            .from("articles")
            .select("id, title, category_slug, tags")
            .or("cover_image_url.is.null,cover_image_url.eq.")
            .order("published_at", { ascending: false })
            .limit(BATCH);

          const processed: Array<{ id: string; ok: boolean }> = [];
          for (const a of pending ?? []) {
            const url = await generateUniqueArticleCover({
              title: a.title,
              categorySlug: a.category_slug,
              tags: a.tags ?? [],
            });
            if (url) {
              const { error } = await supabaseAdmin
                .from("articles")
                .update({ cover_image_url: url })
                .eq("id", a.id);
              processed.push({ id: a.id, ok: !error });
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
