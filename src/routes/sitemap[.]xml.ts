import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { topics } from "@/data/topics";

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const SITE = "https://glamouryestilo.com";
        const staticUrls = [
          "", "/moda", "/belleza", "/certamenes", "/glamour", "/turismo", "/gastronomia",
          "/personalidades", "/revista", "/talento", "/buscar", "/coberturas",
          ...topics.map((t) => `/coberturas/${t.slug}`),
          "/nosotros", "/contacto", "/estandares-editoriales", "/mediakit", "/privacidad",
        ];


        try {
          const supabase = createClient(
            process.env.SUPABASE_URL!,
            process.env.SUPABASE_PUBLISHABLE_KEY!,
            { auth: { persistSession: false, autoRefreshToken: false } },
          );
          const { data: articles, error: articlesError } = await supabase
            .from("articles")
            .select("slug, published_at")
            .eq("is_published", true)
            .neq("publication_mode", "excerpt")
            .order("published_at", { ascending: false })
            .limit(5000);
          if (articlesError) console.error("[sitemap.xml] articles error", articlesError);
          const { data: personalities, error: personalitiesError } = await supabase
            .from("personalities")
            .select("slug, updated_at")
            .limit(1000);
          if (personalitiesError) console.error("[sitemap.xml] personalities error", personalitiesError);
          const { data: editions, error: editionsError } = await supabase
            .from("magazine_editions")
            .select("slug, updated_at")
            .eq("status", "published")
            .limit(500);
          if (editionsError) console.error("[sitemap.xml] editions error", editionsError);

          const entries = [
            ...staticUrls.map((p) => `<url><loc>${SITE}${p}</loc><changefreq>daily</changefreq></url>`),
            ...(articles ?? []).map((a) => `<url><loc>${SITE}/articulo/${a.slug}</loc><lastmod>${new Date(a.published_at).toISOString()}</lastmod></url>`),
            ...(personalities ?? []).map((p) => `<url><loc>${SITE}/personalidades/${p.slug}</loc>${p.updated_at ? `<lastmod>${new Date(p.updated_at).toISOString()}</lastmod>` : ""}</url>`),
            ...(editions ?? []).map((e) => `<url><loc>${SITE}/revista/${e.slug}</loc>${e.updated_at ? `<lastmod>${new Date(e.updated_at).toISOString()}</lastmod>` : ""}</url>`),
          ].join("\n  ");



          const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  ${entries}
</urlset>`;
          return new Response(xml, {
            headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" },
          });
        } catch {
          return new Response(`<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"/>`, {
            headers: { "Content-Type": "application/xml; charset=utf-8" },
          });
        }
      },
    },
  },
});
