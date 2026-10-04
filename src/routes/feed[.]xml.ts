import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";

/**
 * RSS 2.0 feed para Google News, Discover y agregadores.
 * Últimos 50 artículos publicados con miniatura estable en dominio propio.
 */
export const Route = createFileRoute("/feed.xml")({
  server: {
    handlers: {
      GET: async () => {
        const SITE = "https://glamouryestilo.com";
        const FEED_TITLE = "Glamour & Estilo";
        const FEED_DESCRIPTION =
          "Noticias de moda, belleza, celebridades, certámenes, glamour y turismo de lujo en español.";

        let items = "";
        try {
          const supabase = createClient(
            process.env.SUPABASE_URL!,
            process.env.SUPABASE_PUBLISHABLE_KEY!,
            { auth: { persistSession: false, autoRefreshToken: false } },
          );

          const { data: articles, error } = await supabase
            .from("articles")
            .select(
              "slug, title, excerpt, category_slug, published_at, author, cover_image_url",
            )
            .eq("is_published", true)
            .neq("publication_mode", "excerpt")
            .order("published_at", { ascending: false })
            .limit(50);

          if (error) console.error("[feed.xml] supabase error", error);

          items = (articles ?? [])
            .map((a) => {
              const link = `${SITE}/articulo/${a.slug}`;
              const pubDate = new Date(a.published_at).toUTCString();
              const imageUrl = `${SITE}/api/public/og/${encodeURIComponent(a.slug)}.jpg`;
              const category = capitalize(a.category_slug ?? "");
              const description = (a.excerpt ?? "").substring(0, 500);
              const visibleAuthor = String(a.author ?? "")
                .replace(/Redacción Glamour\s*(?:&|y)\s*Estilo/gi, "")
                .trim();
              return `
    <item>
      <title>${escapeXml(a.title)}</title>
      <link>${link}</link>
      <guid isPermaLink="true">${link}</guid>
      <pubDate>${pubDate}</pubDate>
      <description>${escapeXml(description)}</description>
      ${visibleAuthor ? `<author>noreply@glamouryestilo.com (${escapeXml(visibleAuthor)})</author>` : ""}
      <category>${escapeXml(category)}</category>
      <enclosure url="${escapeXml(imageUrl)}" type="image/jpeg" length="0" />
      <media:content url="${escapeXml(imageUrl)}" medium="image" />
      <media:thumbnail url="${escapeXml(imageUrl)}" />
      <source url="${SITE}/feed.xml">Glamour &amp; Estilo</source>
    </item>`;
            })
            .join("");
        } catch (e) {
          console.error("[feed.xml] fatal", e);
        }

        const buildDate = new Date().toUTCString();
        const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"
     xmlns:media="http://search.yahoo.com/mrss/"
     xmlns:content="http://purl.org/rss/1.0/modules/content/"
     xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(FEED_TITLE)}</title>
    <link>${SITE}</link>
    <description>${escapeXml(FEED_DESCRIPTION)}</description>
    <language>es</language>
    <copyright>© ${new Date().getFullYear()} Glamour &amp; Estilo</copyright>
    <lastBuildDate>${buildDate}</lastBuildDate>
    <generator>Glamour &amp; Estilo Editorial Engine</generator>
    <atom:link href="${SITE}/feed.xml" rel="self" type="application/rss+xml" />${items}
  </channel>
</rss>`;

        return new Response(xml, {
          headers: {
            "Content-Type": "application/rss+xml; charset=utf-8",
            "Cache-Control": "public, max-age=300",
          },
        });
      },
    },
  },
});

function escapeXml(s: string): string {
  return s.replace(
    /[<>&'"]/g,
    (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" }[c] ?? c),
  );
}

function capitalize(s: string): string {
  if (!s) return "";
  return s.charAt(0).toUpperCase() + s.slice(1);
}
