import { createFileRoute } from '@tanstack/react-router';
import { dbRead } from '@/lib/v2/db.server';
import { siteUrl } from '@/lib/v2/seo';

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export const Route = createFileRoute('/sitemap.xml')({
  server: {
    handlers: {
      GET: async () => {
        const BASE = siteUrl();
        const [articles, cats, events] = await Promise.all([
          dbRead().from('ge_articles').select('slug, updated_at').eq('status', 'published').order('updated_at', { ascending: false }).limit(1000),
          dbRead().from('ge_categories').select('slug'),
          dbRead().from('ge_events').select('slug').order('starts_at', { ascending: true }).limit(500),
        ]);

        const urls: string[] = [
          { loc: BASE, freq: 'hourly', pri: '1.0' },
          { loc: `${BASE}/agenda`, freq: 'daily', pri: '0.9' },
          { loc: `${BASE}/revista`, freq: 'daily', pri: '0.6' },
        ].map((u) => `  <url><loc>${esc(u.loc)}</loc><changefreq>${u.freq}</changefreq><priority>${u.pri}</priority></url>`);

        for (const c of cats.data ?? []) {
          urls.push(`  <url><loc>${esc(`${BASE}/categorias/${c.slug}`)}</loc><changefreq>daily</changefreq><priority>0.8</priority></url>`);
        }
        for (const a of articles.data ?? []) {
          const lastmod = a.updated_at ? `<lastmod>${new Date(a.updated_at).toISOString()}</lastmod>` : '';
          urls.push(`  <url><loc>${esc(`${BASE}/noticias/${a.slug}`)}</loc>${lastmod}<priority>0.6</priority></url>`);
        }
        for (const e of events.data ?? []) {
          urls.push(`  <url><loc>${esc(`${BASE}/agenda/${e.slug}`)}</loc><changefreq>daily</changefreq><priority>0.7</priority></url>`);
        }

        const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>`;
        return new Response(xml, { headers: { 'content-type': 'application/xml; charset=utf-8' } });
      },
    },
  },
});
