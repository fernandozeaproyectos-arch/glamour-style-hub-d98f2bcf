import { createFileRoute } from "@tanstack/react-router";
import { dbRead } from "@/lib/v2/db.server";
import { newsEntry, sitemapResponse, sitemapUnavailable, urlset } from "@/lib/v2/sitemap";

export const Route = createFileRoute("/sitemap-news.xml")({
  server: {
    handlers: {
      GET: async () => {
        try {
          const now = new Date();
          const { data, error } = await dbRead()
            .from("ge_articles")
            .select("slug, title, published_at")
            .eq("status", "published")
            .gte("published_at", new Date(now.getTime() - 48 * 3600000).toISOString())
            .lte("published_at", now.toISOString())
            .order("published_at", { ascending: false })
            .limit(1000);
          if (error) return sitemapUnavailable();
          return sitemapResponse(
            urlset(
              (data || []).map((a) => newsEntry(a, now)).filter((x): x is string => !!x),
              true,
            ),
          );
        } catch {
          return sitemapUnavailable();
        }
      },
    },
  },
});
