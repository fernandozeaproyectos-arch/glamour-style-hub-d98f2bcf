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
          const { fingerprintImage } = await import(
            "@/lib/editorial/image-fingerprint.server"
          );
          const { getOfficialCoverForArticle, isArticleCoverUrlAllowed } = await import(
            "@/lib/article-images"
          );

          const { data: pending } = await supabaseAdmin
            .from("articles")
            .select("id, title, category_slug, tags, source_url, cover_image_url")
            .or("cover_image_url.is.null,cover_image_url.eq.")
            .order("published_at", { ascending: false })
            .limit(BATCH);

          interface Picked { url: string; hash: string; etag: string | null }

          const tryCover = async (url: string | null): Promise<Picked | null> => {
            if (!url || !isArticleCoverUrlAllowed(url)) return null;
            const { data: urlClash } = await supabaseAdmin
              .from("articles").select("id").eq("cover_image_url", url).maybeSingle();
            if (urlClash) return null;
            const fp = await fingerprintImage(url);
            if (!fp) return null;
            const { data: hashClash } = await supabaseAdmin
              .from("articles").select("id").eq("cover_image_hash", fp.hash).maybeSingle();
            if (hashClash) return null;
            return { url, hash: fp.hash, etag: fp.etag };
          };

          const processed: Array<{ id: string; ok: boolean; src?: string }> = [];
          for (const a of pending ?? []) {
            let picked: Picked | null = null;

            if (a.source_url) {
              const og = await scrapeOgImage(a.source_url);
              picked = await tryCover(og);
            }

            if (!picked) {
              const candidate = getOfficialCoverForArticle({
                title: a.title,
                category_slug: a.category_slug,
                tags: a.tags ?? [],
              });
              picked = await tryCover(candidate);
            }

            if (picked) {
              const { error } = await supabaseAdmin
                .from("articles")
                .update({
                  cover_image_url: picked.url,
                  cover_image_hash: picked.hash,
                  cover_image_etag: picked.etag,
                })
                .eq("id", a.id);
              processed.push({ id: a.id, ok: !error, src: picked.url });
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
