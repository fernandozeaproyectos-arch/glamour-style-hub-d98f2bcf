import { abs, SITE_NAME } from "./seo";

export function xmlEscape(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
export function validDate(value?: string | null): string | undefined {
  if (!value) return undefined;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}
export function urlEntry(path: string, updated?: string | null, extra = ""): string {
  const date = validDate(updated);
  return `<url><loc>${xmlEscape(abs(path))}</loc>${date ? `<lastmod>${date}</lastmod>` : ""}${extra}</url>`;
}
export function urlset(entries: string[], news = false): string {
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"${news ? ' xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"' : ""}>${entries.join("")}</urlset>`;
}
export function newsEntry(
  article: { slug: string; title: string; published_at: string | null },
  now = new Date(),
): string | null {
  const date = validDate(article.published_at);
  if (!date || Date.parse(date) > now.getTime() || Date.parse(date) < now.getTime() - 48 * 3600000)
    return null;
  return urlEntry(
    `/noticias/${article.slug}`,
    null,
    `<news:news><news:publication><news:name>${xmlEscape(SITE_NAME)}</news:name><news:language>es</news:language></news:publication><news:publication_date>${date}</news:publication_date><news:title>${xmlEscape(article.title)}</news:title></news:news>`,
  );
}
export function sitemapResponse(xml: string): Response {
  return new Response(xml, {
    headers: {
      "content-type": "application/xml; charset=utf-8",
      "cache-control": "public, max-age=300, s-maxage=300",
      "x-content-type-options": "nosniff",
    },
  });
}
export function sitemapUnavailable(): Response {
  return new Response("Sitemap temporalmente no disponible", {
    status: 503,
    headers: { "retry-after": "300", "cache-control": "no-store" },
  });
}
