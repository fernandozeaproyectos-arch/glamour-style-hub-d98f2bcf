import { sameSourceOrigin } from "../editorial/policy";
export function agendaDetailLinks(html: string, page: string) {
  const links = new Set<string>();
  for (const match of html.matchAll(/<a\b[^>]*href\s*=\s*["']([^"']+)["']/gi)) {
    try {
      const url = new URL(match[1].replace(/&amp;/g, "&"), page);
      url.hash = "";
      for (const key of [...url.searchParams.keys()])
        if (key.startsWith("utm_")) url.searchParams.delete(key);
      if (
        !sameSourceOrigin(url.href, page) ||
        url.href === page ||
        /\.(?:pdf|png|jpe?g|gif|svg|zip)$/i.test(url.pathname)
      )
        continue;
      if (
        !/\/(?:eventos?|events?|todos-los-eventos|conciertos?|cartelera|presentaciones?|agenda|calendar|shows|whats-on)(?:\/|$)/i.test(
          url.pathname,
        )
      )
        continue;
      links.add(url.href);
      if (links.size === 200) break;
    } catch {
      /* Invalid links are not discovered sources. */
    }
  }
  return [...links];
}
