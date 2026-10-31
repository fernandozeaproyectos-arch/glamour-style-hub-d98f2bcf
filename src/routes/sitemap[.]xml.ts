import { createFileRoute } from "@tanstack/react-router";
import { dbRead } from "@/lib/v2/db.server";
import { abs } from "@/lib/v2/seo";
import { sitemapResponse, sitemapUnavailable, urlEntry, urlset, xmlEscape } from "@/lib/v2/sitemap";

const PAGE_SIZE = 1000;
export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const url = new URL(request.url);
          const kind = url.searchParams.get("tipo");
          const page = Number(url.searchParams.get("pagina") || "1");
          if (
            !Number.isSafeInteger(page) ||
            page < 1 ||
            page > 100000 ||
            (kind && !["noticias", "eventos", "paginas"].includes(kind))
          )
            return new Response("Sitemap no encontrado", { status: 404 });
          const now = new Date().toISOString();
          if (!kind) {
            const [articles, events] = await Promise.all([
              dbRead()
                .from("ge_articles")
                .select("id", { count: "exact", head: true })
                .eq("status", "published")
                .lte("published_at", now),
              dbRead().from("ge_events").select("id", { count: "exact", head: true }),
            ]);
            if (articles.error || events.error) return sitemapUnavailable();
            const paths = ["/sitemap.xml?tipo=paginas", "/sitemap-news.xml"];
            for (const [type, total] of [
              ["noticias", articles.count || 0],
              ["eventos", events.count || 0],
            ] as const) {
              for (let n = 1; n <= Math.ceil(total / PAGE_SIZE); n++)
                paths.push(`/sitemap.xml?tipo=${type}&pagina=${n}`);
            }
            return sitemapResponse(
              `<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map((path) => `<sitemap><loc>${xmlEscape(abs(path))}</loc></sitemap>`).join("")}</sitemapindex>`,
            );
          }
          if (kind === "paginas") {
            if (page !== 1) return new Response("No encontrado", { status: 404 });
            const { data, error } = await dbRead()
              .from("ge_categories")
              .select("slug")
              .order("slug");
            if (error) return sitemapUnavailable();
            return sitemapResponse(
              urlset(
                [
                  "/",
                  "/agenda",
                  "/revista",
                  ...(data || []).map((c) => `/categorias/${c.slug}`),
                ].map((p) => urlEntry(p)),
              ),
            );
          }
          const start = (page - 1) * PAGE_SIZE;
          if (kind === "noticias") {
            const { data, error } = await dbRead()
              .from("ge_articles")
              .select("slug, updated_at")
              .eq("status", "published")
              .lte("published_at", now)
              .order("id")
              .range(start, start + PAGE_SIZE - 1);
            if (error) return sitemapUnavailable();
            if (!data?.length) return new Response("No encontrado", { status: 404 });
            return sitemapResponse(
              urlset(data.map((a) => urlEntry(`/noticias/${a.slug}`, a.updated_at))),
            );
          }
          const { data, error } = await dbRead()
            .from("ge_events")
            .select("slug")
            .order("id")
            .range(start, start + PAGE_SIZE - 1);
          if (error) return sitemapUnavailable();
          if (!data?.length) return new Response("No encontrado", { status: 404 });
          return sitemapResponse(urlset(data.map((e) => urlEntry(`/agenda/${e.slug}`))));
        } catch {
          return sitemapUnavailable();
        }
      },
    },
  },
});
