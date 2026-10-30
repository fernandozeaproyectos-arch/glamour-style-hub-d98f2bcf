import { createFileRoute } from '@tanstack/react-router';
import { siteUrl } from '@/lib/v2/seo';

export const Route = createFileRoute('/robots.txt')({
  server: {
    handlers: {
      GET: () => {
        const BASE = siteUrl();
        return new Response(
          `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nDisallow: /revista/imprimir\n\nSitemap: ${BASE}/sitemap.xml\n`,
          { headers: { 'content-type': 'text/plain; charset=utf-8' } },
        );
      },
    },
  },
});
