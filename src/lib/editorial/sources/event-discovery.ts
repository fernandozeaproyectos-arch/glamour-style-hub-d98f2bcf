import { sameSourceOrigin } from "../policy";

/** Only detail URLs on the official site; no search engines or recursive crawl. */
export function eventDetailLinks(html: string, page: string): string[] {
  const links = new Set<string>();
  for (const match of html.matchAll(/<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>/gi)) {
    try {
      const url = new URL(match[1].replace(/&amp;/g, "&"), page);
      url.hash = "";
      if (!sameSourceOrigin(url.href, page) || url.href === page) continue;
      if (
        !/\/(?:evento[s]?|event[s]?|todos-los-eventos|concierto[s]?|cartelera|presentacion(?:es)?)\/[^/]+/i.test(
          url.pathname,
        )
      )
        continue;
      if (/\.(?:pdf|png|jpg|jpeg|gif|svg|zip)$/i.test(url.pathname)) continue;
      links.add(url.href);
      if (links.size >= 6) break;
    } catch {
      /* malformed links cannot confirm an official event */
    }
  }
  return [...links];
}
