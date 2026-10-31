/* RSS 2.0 — sindicación para lectores, agregadores y motores. */
import { createFileRoute } from "@tanstack/react-router";
import { dbRead } from "@/lib/v2/db.server";
import { siteUrl, SITE_NAME } from "@/lib/v2/seo";

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export const Route = createFileRoute("/feed.xml")({
  server: {
    handlers: {
      GET: async () => {
        const BASE = siteUrl();
        const { data: rows, error } = await dbRead()
          .from("ge_articles")
          .select("slug, title, lead, image_url, source_name, published_at")
          .eq("status", "published")
          .lte("published_at", new Date().toISOString())
          .order("published_at", { ascending: false })
          .limit(60);

        if (error)
          return new Response("Feed temporalmente no disponible", {
            status: 503,
            headers: { "retry-after": "300", "cache-control": "no-store" },
          });
        const items = (rows ?? [])
          .filter((a) => a.published_at && !Number.isNaN(Date.parse(a.published_at)))
          .map((a) => {
            const link = `${BASE}/noticias/${a.slug}`;
            const fecha = new Date(a.published_at!).toUTCString();
            return [
              "    <item>",
              `      <title>${esc(a.title)}</title>`,
              `      <link>${esc(link)}</link>`,
              `      <guid isPermaLink="true">${esc(link)}</guid>`,
              `      <pubDate>${fecha}</pubDate>`,
              a.lead ? `      <description>${esc(a.lead)}</description>` : "",
              a.image_url ? `      <media:content url="${esc(a.image_url)}" medium="image" />` : "",
              "    </item>",
            ]
              .filter(Boolean)
              .join("\n");
          });

        const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${esc(SITE_NAME)}</title>
    <link>${esc(BASE)}</link>
    <description>Celebridades, moda y belleza — redacción propia.</description>
    <language>es</language>
    <atom:link href="${BASE}/feed.xml" rel="self" type="application/rss+xml" />
${items.join("\n")}
  </channel>
</rss>`;

        return new Response(xml, {
          headers: {
            "content-type": "application/rss+xml; charset=utf-8",
            "cache-control": "public, max-age=300, s-maxage=300",
          },
        });
      },
    },
  },
});
