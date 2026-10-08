import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";

/**
 * Google News sitemap. Includes only articles from the last 48 hours,
 * per Google News guidelines. Adds image extension using the same stable
 * same-domain thumbnail URL served to social crawlers.
 */
export const Route = createFileRoute("/sitemap-news.xml")({
  server: {
    handlers: {
      GET: async () => {
        const SITE = "https://glamouryestilo.com";
        try {
          const supabase = createClient(
            process.env.SUPABASE_URL!,
            process.env.SUPABASE_PUBLISHABLE_KEY!,
            { auth: { persistSession: false, autoRefreshToken: false } },
          );
          const cutoff = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();
          const { data, error } = await supabase
            .from("articles")
            .select("slug, title, published_at")
            .eq("is_published", true)
            .not("publication_mode", "in", "(excerpt,review)")
            .in("article_type", ["external", "special"])
            .lte("published_at", new Date().toISOString())
            .gte("published_at", cutoff)
            .order("published_at", { ascending: false })
            .limit(1000);


          if (error) throw error;
          const urls = (data ?? []).map((a) => {
            const articleUrl = `${SITE}/articulo/${a.slug}`;
            const imageUrl = `${SITE}/api/public/og/${encodeURIComponent(a.slug)}.jpg`;
            return `
  <url>
    <loc>${escapeXml(articleUrl)}</loc>
    <news:news>
      <news:publication>
        <news:name>Glamour &amp; Estilo</news:name>
        <news:language>es</news:language>
      </news:publication>
      <news:publication_date>${new Date(a.published_at).toISOString()}</news:publication_date>
      <news:title>${escapeXml(a.title)}</news:title>
    </news:news>
    <image:image>
      <image:loc>${escapeXml(imageUrl)}</image:loc>
      <image:title>${escapeXml(a.title)}</image:title>
    </image:image>
  </url>`;
          }).join("");

          const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">${urls}
</urlset>`;
          return new Response(xml, {
            headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=600" },
          });
        } catch (e) {
          return new Response(`<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"/>`, {
            status: 503,
            headers: { "Content-Type": "application/xml; charset=utf-8" },
          });
        }
      },
    },
  },
});

function escapeXml(s: string): string {
  return s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" }[c] ?? c));
}
