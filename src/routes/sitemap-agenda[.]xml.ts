import { createFileRoute } from "@tanstack/react-router";
import { escapeHtml } from "@/lib/editorial/policy";
export const Route = createFileRoute("/sitemap-agenda.xml")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const { adminAgendaDb } = await import("@/lib/agenda/db.server");
          const db = await adminAgendaDb();
          const raw = new URL(request.url).searchParams.get("page");
          const response = (xml: string) =>
            new Response(`<?xml version="1.0" encoding="UTF-8"?>${xml}`, {
              headers: {
                "Content-Type": "application/xml; charset=utf-8",
                "Cache-Control": "public, max-age=900",
              },
            });
          if (raw === null) {
            const { count, error } = await db
              .from("agenda_events")
              .select("id", { count: "exact", head: true })
              .eq("is_published", true);
            if (error) throw new Error("unavailable");
            const pages = Math.max(1, Math.ceil((count ?? 0) / 1000));
            return response(
              `<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${Array.from({ length: pages }, (_, i) => `<sitemap><loc>https://glamouryestilo.com/sitemap-agenda.xml?page=${i}</loc></sitemap>`).join("")}</sitemapindex>`,
            );
          }
          if (!/^\d{1,6}$/.test(raw)) return new Response("Página inválida", { status: 400 });
          const page = Number(raw);
          const events = await db
            .from("agenda_events")
            .select("slug,updated_at,venue_id")
            .eq("is_published", true)
            .order("id")
            .range(page * 1000, page * 1000 + 999);
          if (events.error) throw new Error("unavailable");
          const venueIds = [...new Set((events.data ?? []).map((e) => e.venue_id))];
          const venues = venueIds.length
            ? await db
                .from("agenda_venues")
                .select("id,slug,city_id")
                .in("id", venueIds)
                .eq("is_verified", true)
            : { data: [], error: null };
          if (venues.error) throw new Error("unavailable");
          const cityIds = [...new Set((venues.data ?? []).map((v) => v.city_id))];
          const cities = cityIds.length
            ? await db.from("agenda_cities").select("id,slug").in("id", cityIds)
            : { data: [], error: null };
          if (cities.error) throw new Error("unavailable");
          const urls = [
            ...events.data!.map((e) => ({ path: `/agenda/evento/${e.slug}`, date: e.updated_at })),
            ...(venues.data ?? []).map((v) => ({ path: `/agenda/recinto/${v.slug}`, date: null })),
            ...(cities.data ?? []).map((c) => ({ path: `/agenda/ciudad/${c.slug}`, date: null })),
          ];
          return response(
            `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => `<url><loc>${escapeHtml("https://glamouryestilo.com" + u.path)}</loc>${u.date ? `<lastmod>${new Date(u.date).toISOString()}</lastmod>` : ""}</url>`).join("")}</urlset>`,
          );
        } catch {
          return new Response("Agenda no disponible", {
            status: 503,
            headers: { "Cache-Control": "no-store" },
          });
        }
      },
    },
  },
});
