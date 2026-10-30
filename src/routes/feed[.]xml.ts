/* RSS 2.0 — sindicación para lectores, agregadores y motores. */
import { createFileRoute } from '@tanstack/react-router';
import { dbRead } from '@/lib/v2/db.server';
import { siteUrl, SITE_NAME } from '@/lib/v2/seo';

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export const Route = createFileRoute('/feed.xml')({
  server: {
    handlers: {
      GET: async () => {
        const BASE = siteUrl();
        const { data: rows } = await dbRead()
          .from('ge_articles')
          .select('slug, title, lead, image_url, source_name, published_at')
          .eq('status', 'published')
          .order('published_at', { ascending: false })
          .limit(60);

        const items = (rows ?? []).map((a) => {
          const link = `${BASE}/noticias/${a.slug}`;
          const fecha = a.published_at ? new Date(a.published_at).toUTCString() : new Date().toUTCString();
          return [
            '    <item>',
            `      <title>${esc(a.title)}</title>`,
            `      <link>${esc(link)}</link>`,
            `      <guid isPermaLink="true">${esc(link)}</guid>`,
            `      <pubDate>${fecha}</pubDate>`,
            a.lead ? `      <description>${esc(a.lead)}</description>` : '',
            a.image_url ? `      <enclosure url="${esc(a.image_url)}" type="image/jpeg" />` : '',
            a.source_name ? `      <source>${esc(a.source_name)}</source>` : '',
            '    </item>',
          ].filter(Boolean).join('\n');
        });

        const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>${esc(SITE_NAME)}</title>
    <link>${esc(BASE)}</link>
    <description>Celebridades, moda y belleza — redacción propia.</description>
    <language>es</language>
${items.join('\n')}
  </channel>
</rss>`;

        return new Response(xml, {
          headers: { 'content-type': 'application/rss+xml; charset=utf-8' },
        });
      },
    },
  },
});
