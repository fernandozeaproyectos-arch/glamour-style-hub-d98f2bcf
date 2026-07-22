import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";

/**
 * Feed RSS 2.0 para Google News y agregadores.
 * Incluye los últimos 50 artículos publicados con metadatos completos.
 */
export const Route = createFileRoute("/feed.xml")({
  server: {
    handlers: {
      GET: async () => {
        const SITE = "https://glamouryestilo.com";
        const FEED_TITLE = "Glamour & Estilo";
        const FEED_DESCRIPTION = "Noticias de moda, belleza, celebridades, certámenes, glamour y turismo de lujo en español.";

        try {
          const supabase = createClient(
            process.env.SUPABASE_URL!,
            process.env.SUPABASE_PUBLISHABLE_KEY!,
            { auth: { persistSession: false, autoRefreshToken: false } },
          );

          const { data: articles } = await supabase
            .from("articles")
            .select("slug, title, excerpt, content, category_slug, published_at, updated_at, author, cover_image_url, cover_image_alt")
            .eq("is_published", true)
            .order("published_at", { ascending: false })
            .limit(50);

          const buildDate = new Date();
          const items = (articles ?? []).map((a) => {
            const link = `${SITE}/articulo/${a.slug}`;
            const pubDate = toRfc822(new Date(a.published_at));
            const imageUrl = a.cover_image_url || `${SITE}/api/public/og/${encodeURIComponent(a.slug)}.jpg`;
            const category = capitalize(a.category_slug);
            const content = stripHtml(a.content ?? a.excerpt ?? "").substring(0, 500);

            return `
    <item>
      <title>${escapeXml(a.title)}</title>
      <link>${link}</link>
      <guid isPermaLink="true">${link}</guid>
      <pubDate>${pubDate}</pubDate>
      <description>${escapeXml(content)}</description>
      <author>${escapeXml(a.author || "Redacción Glamour & Estilo")}</author>
      <category>${escapeXml(category)}</category>
      <media:content url="${escapeXml(imageUrl)}" medium="image" />
      <source url="${SITE}">Glamour &amp; Estilo</source>
    </item>`;
          }).join("");

          const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"
     xmlns:media="http://search.yahoo.com/mrss/"
     xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <title>${escapeXml(FEED_TITLE)}</title>
    <link>${SITE}</link>
    <description>${escapeXml(FEED_DESCRIPTION)}</description>
    <language>es</language>
    <copyright>© ${buildDate.getFullYear()} Glamour &amp; Estilo</copyright>
    <lastBuildDate>${toRfc822(buildDate)}</lastBuildDate>
    <generator>Glamour &amp; Estilo Editorial Engine</generator>
    <image>
      <url>${SITE}/__l5e/assets-v1/3a9433c9-4297-4aa6-9fa9-4c5180a5dc15/logo-square.png</url>
      <title>${escapeXml(FEED_TITLE)}</title>
      <link>${SITE}</link>
    </image>
    <atom:link href="${SITE}/feed.xml" rel="self" type="application/rss+xml" xmlns:atom="http://www.w3.org/2005/Atom" />${items}
  </channel>
</rss>`;

          return new Response(xml, {
            headers: {
              "Content-Type": "application/rss+xml; charset=utf-8",
              "Cache-Control": "public, max-age=300",
            },
          });
        } catch {
          return new Response(`<?xml version="1.0"?><rss version="2.0"><channel><title>Glamour &amp; Estilo</title><link>${SITE}</link></channel></rss>`, {
            headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
          });
        }
      },
    },
  },
});

function escapeXml(s: string): string {
  return s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" }[c]!));
}

function toRfc822(d: Date): string {
  return d.toUTCString();
}

function capitalize(s: string): string {
  if (!s) return "";
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[^>]*>.*?<\/script>/gi, "")
    .replace(/<style[^>]*>.*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
