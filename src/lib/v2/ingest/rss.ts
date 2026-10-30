/* ============================================================
   Parser RSS/Atom propio (sin dependencias, compatible con el
   runtime de servidor). Reemplaza a rss-parser de la versión
   Next.js. Extrae título, enlace, fecha, contenido e imágenes.
   ============================================================ */

export interface RawFeedItem {
  title?: string;
  link?: string;
  pubDate?: string;
  isoDate?: string;
  content?: string;
  contentSnippet?: string;
  'content:encoded'?: string;
  enclosure?: { url?: string; type?: string };
  'media:content'?: unknown;
  'media:thumbnail'?: unknown;
}

export interface ParsedFeed {
  items: RawFeedItem[];
}

function decodeXml(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-f]+);/gi, (_m, h: string) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_m, d: string) => String.fromCharCode(Number(d)))
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ');
}

/** Texto interior de la primera etiqueta <tag> dentro de un bloque XML. */
function tag(block: string, name: string): string | undefined {
  const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'));
  if (!m) return undefined;
  const v = decodeXml(m[1]).trim();
  return v === '' ? undefined : v;
}

/** URL de un tag de enlace RSS (<link>texto</link>) o Atom (<link href="..."/>). */
function linkOf(block: string): string | undefined {
  const atom = block.match(/<link[^>]+href=["']([^"']+)["'][^>]*\/?>/i);
  if (atom) return decodeXml(atom[1]).trim();
  return tag(block, 'link');
}

/** Atributos url/type de <enclosure> o <media:content>. */
function mediaAttrs(block: string, name: string): Record<string, string> | undefined {
  const m = block.match(new RegExp(`<${name}([^>]*)/?>`, 'i'));
  if (!m) return undefined;
  const attrs: Record<string, string> = {};
  for (const a of m[1].matchAll(/([\w:-]+)=["']([^"']*)["']/g)) attrs[a[1]] = a[2];
  return attrs;
}

function stripTags(s: string): string {
  return decodeXml(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function itemFromBlock(block: string): RawFeedItem {
  const contentEncoded = tag(block, 'content:encoded');
  const description = tag(block, 'description');
  const summary = tag(block, 'summary');
  const pubDate = tag(block, 'pubDate') ?? tag(block, 'published') ?? tag(block, 'updated') ?? tag(block, 'dc:date');
  const enclosure = mediaAttrs(block, 'enclosure');
  const mediaContent = mediaAttrs(block, 'media:content');
  const mediaThumb = mediaAttrs(block, 'media:thumbnail');
  const rawContent = contentEncoded ?? description ?? summary;
  return {
    title: tag(block, 'title'),
    link: linkOf(block),
    pubDate,
    isoDate: pubDate,
    content: rawContent,
    'content:encoded': contentEncoded,
    contentSnippet: rawContent ? stripTags(rawContent).slice(0, 500) : undefined,
    enclosure: enclosure ? { url: enclosure.url, type: enclosure.type } : undefined,
    'media:content': mediaContent ? { $: mediaContent } : undefined,
    'media:thumbnail': mediaThumb ? { $: mediaThumb } : undefined,
  };
}

/** Parsea un documento RSS 2.0 o Atom a una lista de ítems. */
export function parseFeed(xml: string): ParsedFeed {
  const items: RawFeedItem[] = [];
  // RSS 2.0: <item>…</item>
  for (const m of xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)) {
    items.push(itemFromBlock(m[1]));
  }
  // Atom: <entry>…</entry>
  if (items.length === 0) {
    for (const m of xml.matchAll(/<entry(?:\s[^>]*)?>([\s\S]*?)<\/entry>/gi)) {
      items.push(itemFromBlock(m[1]));
    }
  }
  return { items };
}

/** Descarga y parsea un feed con cabeceras de navegador. */
export async function fetchFeed(url: string, ua: string, timeoutMs = 15000): Promise<ParsedFeed> {
  const res = await fetch(url, {
    headers: {
      'User-Agent': ua,
      Accept: 'application/rss+xml, application/xml, text/xml, */*',
    },
    signal: AbortSignal.timeout(timeoutMs),
    redirect: 'follow',
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} al leer el feed`);
  const buf = await res.arrayBuffer();
  let xml = new TextDecoder('utf-8', { fatal: false }).decode(buf);
  if (/charset=["']?(?:iso-8859-1|windows-1252|latin)/i.test(xml.slice(0, 1000))) {
    try { xml = new TextDecoder('windows-1252').decode(buf); } catch { /* conserva UTF-8 */ }
  }
  const parsed = parseFeed(xml);
  if (parsed.items.length === 0 && !/<(rss|feed|rdf)\b/i.test(xml)) {
    throw new Error('El feed no devolvió XML válido');
  }
  return parsed;
}
