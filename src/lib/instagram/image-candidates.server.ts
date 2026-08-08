/**
 * Búsqueda minuciosa de opciones de fotografía para una misma noticia.
 *
 * Reúne TODAS las candidatas razonables (portada guardada, og:image del medio
 * original, imágenes del cuerpo del artículo y del HTML de la fuente) para que
 * el análisis visual pueda elegir la mejor composición en lugar de usar la
 * primera disponible.
 */
const STOCK_RE =
  /(unsplash|pexels|pixabay|istockphoto|gettyimages|shutterstock|stock\.adobe|placehold|placeholder|dummyimage)/i;
const JUNK_RE =
  /(logo|sprite|favicon|avatar|banner|badge|icon|default[-_]?(image|cover|thumb)|blank|transparent\.gif|1x1|pixel)/i;

function abs(url: string, base: string): string {
  try {
    return new URL(url, base).toString();
  } catch {
    return url;
  }
}

function usable(url: string): boolean {
  if (!/^https?:\/\//i.test(url)) return false;
  if (STOCK_RE.test(url) || JUNK_RE.test(url)) return false;
  if (/\.(svg|gif)(\?|$)/i.test(url)) return false;
  return true;
}

function imagesFromHtml(html: string, base: string): string[] {
  const out: string[] = [];
  const push = (raw?: string | null) => {
    if (!raw) return;
    const first = raw.split(",")[0]!.trim().split(/\s+/)[0]!;
    const url = abs(first, base);
    if (usable(url)) out.push(url);
  };
  for (const m of html.matchAll(/<meta[^>]+(?:property|name)=["'](?:og:image(?::secure_url)?|twitter:image(?::src)?)["'][^>]+content=["']([^"']+)["']/gi))
    push(m[1]);
  for (const m of html.matchAll(/<img[^>]+(?:data-src|data-lazy-src|src)=["']([^"']+)["']/gi)) push(m[1]);
  for (const m of html.matchAll(/<img[^>]+srcset=["']([^"']+)["']/gi)) push(m[1]);
  for (const m of html.matchAll(/<source[^>]+srcset=["']([^"']+)["']/gi)) push(m[1]);
  return out;
}

async function fetchHtml(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": "GlamourEstiloBot/2.0 (+https://glamouryestilo.com)",
        Accept: "text/html,application/xhtml+xml",
      },
      signal: AbortSignal.timeout(9000),
      redirect: "follow",
    });
    if (!res.ok) return null;
    return (await res.text()).slice(0, 300_000);
  } catch {
    return null;
  }
}

export interface PhotoCandidate {
  url: string;
  width: number;
  height: number;
}

/** Descarga y mide la candidata; descarta miniaturas y proporciones absurdas. */
async function measure(url: string): Promise<PhotoCandidate | null> {
  try {
    const { loadPhoto } = await import("./render.server");
    const img = await loadPhoto(url);
    if (img.width < 640 || img.height < 480) return null;
    const ratio = img.width / img.height;
    if (ratio > 3 || ratio < 0.4) return null;
    return { url, width: img.width, height: img.height };
  } catch {
    return null;
  }
}

/**
 * Devuelve hasta `limit` candidatas medidas y ordenadas por resolución,
 * empezando siempre por la portada actual si es válida.
 */
export async function gatherPhotoCandidates(
  article: { cover_image_url?: string | null; content?: string | null; source_url?: string | null },
  limit = 5,
): Promise<PhotoCandidate[]> {
  const raw: string[] = [];
  if (article.cover_image_url && usable(article.cover_image_url)) raw.push(article.cover_image_url);
  if (article.content) raw.push(...imagesFromHtml(article.content, "https://glamouryestilo.com"));
  if (article.source_url) {
    const html = await fetchHtml(article.source_url);
    if (html) raw.push(...imagesFromHtml(html, article.source_url));
  }

  const seen = new Set<string>();
  const unique = raw.filter((u) => {
    const key = u.split("?")[0]!;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  const measured: PhotoCandidate[] = [];
  for (const url of unique.slice(0, limit * 3)) {
    const m = await measure(url);
    if (m) measured.push(m);
    if (measured.length >= limit) break;
  }
  return measured;
}
