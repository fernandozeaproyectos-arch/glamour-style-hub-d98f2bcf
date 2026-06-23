/**
 * Extrae la imagen principal (og:image / twitter:image / link image_src)
 * de la URL original de la noticia. Solo se usa cuando el feed RSS no trae
 * imagen o la que trae no es válida. Sin scraping pesado: una sola petición
 * GET con timeout corto y parseo por regex.
 */
const STOCK_RE = /(unsplash|pexels|pixabay|istockphoto|gettyimages|shutterstock|stock\.adobe|placehold|placeholder|dummyimage|lorempixel|via\.placeholder)/i;
const JUNK_RE  = /(logo|sprite|favicon|avatar|default[-_]?(image|cover|thumb)|blank|transparent\.gif|1x1)/i;

function abs(url: string, base: string): string {
  try { return new URL(url, base).toString(); } catch { return url; }
}

function pick(html: string, re: RegExp): string | null {
  const m = html.match(re);
  return m && m[1] ? m[1].trim() : null;
}

export async function scrapeOgImage(pageUrl: string): Promise<string | null> {
  if (!pageUrl || !/^https?:\/\//i.test(pageUrl)) return null;
  try {
    const res = await fetch(pageUrl, {
      headers: {
        "User-Agent": "GlamourEstiloBot/2.0 (+https://glamouryestilo.com)",
        Accept: "text/html,application/xhtml+xml",
      },
      signal: AbortSignal.timeout(8000),
      redirect: "follow",
    });
    if (!res.ok) return null;
    const html = (await res.text()).slice(0, 200_000);
    const candidates = [
      pick(html, /<meta[^>]+property=["']og:image:secure_url["'][^>]+content=["']([^"']+)["']/i),
      pick(html, /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i),
      pick(html, /<meta[^>]+name=["']og:image["'][^>]+content=["']([^"']+)["']/i),
      pick(html, /<meta[^>]+name=["']twitter:image(?::src)?["'][^>]+content=["']([^"']+)["']/i),
      pick(html, /<link[^>]+rel=["']image_src["'][^>]+href=["']([^"']+)["']/i),
    ].filter(Boolean) as string[];
    for (const raw of candidates) {
      const url = abs(raw, pageUrl);
      if (!/^https?:\/\//i.test(url)) continue;
      if (STOCK_RE.test(url) || JUNK_RE.test(url)) continue;
      return url;
    }
    return null;
  } catch {
    return null;
  }
}
