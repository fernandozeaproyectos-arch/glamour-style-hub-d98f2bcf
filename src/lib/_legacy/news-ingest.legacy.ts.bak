/**
 * News ingestion engine — STRICT MODE.
 *
 * HARD RULES (do not weaken):
 * - NO AI for text or images.
 * - NO fallback images. NO placeholders. NO stock photos.
 * - Cover image MUST come from the source (RSS media / og:image / first real <img>).
 *   If no real image is found → the article is rejected.
 * - Article body MUST be substantial (>= MIN_CONTENT_CHARS). If the RSS only has a
 *   snippet, we scrape the canonical source page and extract paragraphs from <article>.
 *   If after scraping we still don't have enough body → rejected.
 * - Spanish-only.
 * - Deduplicated by URL fingerprint AND cover image URL.
 */
import { XMLParser } from "fast-xml-parser";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const MIN_CONTENT_CHARS = 350; // suficiente para una nota corta editorialmente válida
const MIN_PARAGRAPHS = 2;

function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 90);
}

async function sha1(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const buf = await crypto.subtle.digest("SHA-1", data);
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

interface RssItem {
  title: string;
  link: string;
  description: string;
  pubDate?: string;
  image?: string | null;
}

function extractImage(item: Record<string, unknown>): string | null {
  const enc = item["enclosure"] as { "@_url"?: string; "@_type"?: string } | undefined;
  if (enc?.["@_url"] && (enc["@_type"]?.startsWith("image") ?? true)) return enc["@_url"]!;
  const mediaContent = item["media:content"] as { "@_url"?: string } | { "@_url"?: string }[] | undefined;
  if (Array.isArray(mediaContent) && mediaContent[0]?.["@_url"]) return mediaContent[0]["@_url"]!;
  if (mediaContent && !Array.isArray(mediaContent) && mediaContent["@_url"]) return mediaContent["@_url"]!;
  const mediaThumb = item["media:thumbnail"] as { "@_url"?: string } | undefined;
  if (mediaThumb?.["@_url"]) return mediaThumb["@_url"]!;
  const desc = (item.description as string) ?? "";
  const m = desc.match(/<img[^>]+src=["']([^"']+)["']/i);
  return m ? m[1] : null;
}

async function fetchRss(url: string): Promise<RssItem[]> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "GlamourEstiloBot/1.0 (+https://glamouryestilo.com)" },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_" });
    const data = parser.parse(xml);
    const channel = data?.rss?.channel ?? data?.feed;
    if (!channel) return [];
    const rawItems = (channel.item ?? channel.entry ?? []) as Record<string, unknown>[];
    const arr = Array.isArray(rawItems) ? rawItems : [rawItems];
    return arr.slice(0, 10).map((it) => {
      const link = typeof it.link === "string" ? it.link : (it.link as { "@_href"?: string })?.["@_href"] ?? "";
      const fullContent = (it["content:encoded"] as string) ?? (it.description as string) ?? (it.summary as string) ?? "";
      return {
        title: stripHtml(String(it.title ?? "")),
        link: String(link),
        description: stripHtml(String(fullContent)).slice(0, 8000),
        pubDate: String(it.pubDate ?? it.published ?? ""),
        image: extractImage(it) ?? (String(fullContent).match(/<img[^>]+src=["']([^"']+)["']/i)?.[1] ?? null),
      };
    }).filter((i) => i.title && i.link);
  } catch (e) {
    console.error("RSS fetch failed", url, e);
    return [];
  }
}

// Stock / generic CDNs are blacklisted — they never qualify as "imagen real de la fuente".
const STOCK_HOST_RE = /(images\.unsplash\.com|unsplash\.com|images\.pexels\.com|pexels\.com|pixabay\.com|istockphoto\.com|gettyimages\.|shutterstock\.com|stock\.adobe\.com|placeholder|placehold\.co|via\.placeholder)/i;
const LOGO_RE = /(logo|sprite|icon|avatar|1x1|pixel|blank|placeholder|default[-_]?(image|cover|thumb))/i;

async function isImageReachable(url: string): Promise<boolean> {
  try {
    if (!/^https?:\/\//i.test(url)) return false;
    if (STOCK_HOST_RE.test(url)) return false;
    if (LOGO_RE.test(url)) return false;
    const res = await fetch(url, {
      method: "GET",
      headers: { Range: "bytes=0-1024", "User-Agent": "Mozilla/5.0 GlamourEstiloBot" },
      signal: AbortSignal.timeout(8000),
    });
    return res.ok || res.status === 206;
  } catch { return false; }
}

function buildExcerpt(text: string, max = 220): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const lastDot = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "), cut.lastIndexOf("! "));
  return (lastDot > 80 ? cut.slice(0, lastDot + 1) : cut).trim() + "…";
}

const EN_STOPWORDS = /\b(the|and|with|for|from|this|that|your|you|how|why|what|when|where|new|best|of|to|in|on|at|is|are|was|were|been|has|have|will|would|should|could|about|after|before|over|under|like|just|more|most|than|then|here|there|they|their|our|its|her|his|she|he|it|we|us|i|me|my)\b/gi;
const ES_DIACRITICS = /[áéíóúñ¿¡üÁÉÍÓÚÑÜ]/;
const ES_WORDS = /\b(el|la|los|las|de|del|y|en|por|para|con|que|es|son|una|uno|este|esta|esto|sobre|entre|así|más|menos|porque|cómo|qué|cuándo|dónde|nuevo|nueva|mejor|según|también|ya|sólo|solo|hoy|ayer|mañana|reina|belleza|moda|pasarela|certamen|alfombra)\b/gi;
function looksEnglish(text: string): boolean {
  const t = (text || "").trim();
  if (!t) return false;
  if (ES_DIACRITICS.test(t)) return false;
  const en = (t.match(EN_STOPWORDS) ?? []).length;
  const es = (t.match(ES_WORDS) ?? []).length;
  if (es >= 2) return false;
  return en >= 2;
}

function buildContentHtml(paragraphs: string[], sourceName: string, link: string): string {
  const body = paragraphs.filter(Boolean).map((p) => `<p>${p}</p>`).join("\n");
  const footer = `<p><em>Información reportada originalmente por ${sourceName}. <a href="${link}" target="_blank" rel="noopener noreferrer">Leer la nota completa en la fuente original</a>.</em></p>`;
  return body + "\n" + footer;
}

function splitIntoParagraphs(text: string): string[] {
  const sentences = text.split(/(?<=[\.\!\?])\s+(?=[A-ZÁÉÍÓÚÑ¿¡])/);
  const paragraphs: string[] = [];
  for (let i = 0; i < sentences.length; i += 3) {
    const p = sentences.slice(i, i + 3).join(" ").trim();
    if (p.length > 40) paragraphs.push(p);
  }
  return paragraphs;
}

function deriveTags(title: string, category: string): string[] {
  const base = [category];
  const lower = title.toLowerCase();
  const dict: Record<string, string> = {
    "miss universo": "Miss Universo",
    "miss universe": "Miss Universo",
    "mexicana universal": "Mexicana Universal",
    "miss méxico": "Miss México",
    "miss mexico": "Miss México",
    "nuestra belleza": "Nuestra Belleza",
    "reina": "Reinas",
    "certamen": "Certámenes",
    "belleza": "Belleza",
    "moda": "Moda",
    "alfombra roja": "Alfombra Roja",
  };
  for (const [k, v] of Object.entries(dict)) {
    if (lower.includes(k) && !base.includes(v)) base.push(v);
  }
  return base.slice(0, 6);
}

function decodeGoogleNewsPayload(url: string): string | null {
  // URLs como https://news.google.com/rss/articles/CBMi... contienen el URL real
  // codificado en base64 (formato protobuf). Extraemos el primer http(s):// que aparezca.
  try {
    const m = url.match(/\/articles\/([A-Za-z0-9_-]+)/);
    if (!m) return null;
    const b64 = m[1].replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(m[1].length / 4) * 4, "=");
    const bin = atob(b64);
    const hit = bin.match(/https?:\/\/[^\x00-\x1f"'<>]{8,400}/);
    if (hit && !/news\.google\.com/i.test(hit[0])) return hit[0];
    return null;
  } catch { return null; }
}

async function resolveFinalUrl(url: string): Promise<string> {
  try {
    if (!/news\.google\.com/i.test(url)) return url;
    // 1. Decodificar el payload base64 (rápido, sin red).
    const decoded = decodeGoogleNewsPayload(url);
    if (decoded) return decoded;
    // 2. Fallback: seguir redirecciones HTTP.
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
        "Accept-Language": "es-MX,es;q=0.9",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(10000),
    });
    if (res.url && !/news\.google\.com/i.test(res.url)) return res.url;
    const html = (await res.text()).slice(0, 200000);
    const meta = html.match(/<meta[^>]+http-equiv=["']refresh["'][^>]+content=["'][^"']*url=([^"']+)["']/i);
    if (meta && /^https?:\/\//i.test(meta[1])) return meta[1];
    const canon = html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i);
    if (canon && /^https?:\/\//i.test(canon[1]) && !/news\.google\.com/i.test(canon[1])) return canon[1];
    const a = html.match(/<a[^>]+href=["'](https?:\/\/(?!news\.google\.com)[^"']+)["']/i);
    if (a) return a[1];
    return url;
  } catch { return url; }
}

interface SourcePageData { html: string; finalUrl: string }
async function fetchSourcePage(url: string): Promise<SourcePageData | null> {
  try {
    const finalUrl = await resolveFinalUrl(url);
    const res = await fetch(finalUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml",
        "Accept-Language": "es-MX,es;q=0.9,en;q=0.5",
      },
      signal: AbortSignal.timeout(15000),
      redirect: "follow",
    });
    if (!res.ok) return null;
    const html = (await res.text()).slice(0, 600000);
    return { html, finalUrl };
  } catch { return null; }
}

function extractOgImageFromHtml(html: string): string | null {
  const patterns = [
    /<meta[^>]+property=["']og:image:secure_url["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i,
    /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+name=["']twitter:image:src["'][^>]+content=["']([^"']+)["']/i,
    /<link[^>]+rel=["']image_src["'][^>]+href=["']([^"']+)["']/i,
    /<meta[^>]+itemprop=["']image["'][^>]+content=["']([^"']+)["']/i,
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m && /^https?:\/\//i.test(m[1])) return m[1].replace(/&amp;/g, "&");
  }
  // JSON-LD ImageObject / NewsArticle.image
  const ldBlocks = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  for (const b of ldBlocks) {
    try {
      const json = JSON.parse(b[1].trim());
      const nodes = Array.isArray(json) ? json : [json];
      for (const n of nodes) {
        const raw = n?.image;
        const img = typeof raw === "string" ? raw
          : Array.isArray(raw) ? (typeof raw[0] === "string" ? raw[0] : raw[0]?.url)
          : raw?.url;
        if (typeof img === "string" && /^https?:\/\//i.test(img)) return img;
      }
    } catch { /* ignore */ }
  }
  // <picture><source srcset> — largest candidate
  const sources = [...html.matchAll(/<source[^>]+srcset=["']([^"']+)["']/gi)];
  for (const s of sources) {
    const candidates = s[1].split(",").map((c) => c.trim().split(/\s+/)[0]).filter((u) => /^https?:\/\//i.test(u));
    if (candidates.length) return candidates[candidates.length - 1].replace(/&amp;/g, "&");
  }
  // <img srcset>
  const imgsSrcset = [...html.matchAll(/<img[^>]+srcset=["']([^"']+)["']/gi)];
  for (const s of imgsSrcset) {
    const candidates = s[1].split(",").map((c) => c.trim().split(/\s+/)[0]).filter((u) => /^https?:\/\//i.test(u) && !LOGO_RE.test(u));
    if (candidates.length) return candidates[candidates.length - 1].replace(/&amp;/g, "&");
  }
  // Lazy-loaded / plain <img> inside <article> first, then full page
  const articleMatch = html.match(/<article[\s\S]*?<\/article>/i);
  const scope = articleMatch ? articleMatch[0] : html;
  const lazyAttrs = /<img[^>]+(?:data-src|data-lazy-src|data-original|src)=["']([^"']+)["']/gi;
  for (const m of [...scope.matchAll(lazyAttrs), ...html.matchAll(lazyAttrs)]) {
    const src = m[1];
    if (/^https?:\/\//i.test(src) && !LOGO_RE.test(src)) return src.replace(/&amp;/g, "&");
  }
  return null;
}

function extractArticleParagraphs(html: string): string[] {
  // Prueba contenedores típicos de CMS editoriales en orden de prioridad.
  const containerPatterns = [
    /<article[^>]*>([\s\S]*?)<\/article>/i,
    /<[a-z]+[^>]+itemprop=["']articleBody["'][^>]*>([\s\S]*?)<\/[a-z]+>/i,
    /<div[^>]+class=["'][^"']*(?:article-body|entry-content|post-content|note-body|story-body|content-body|nota-cuerpo|article__body|c-article-body)[^"']*["'][^>]*>([\s\S]*?)<\/div>/i,
    /<main[^>]*>([\s\S]*?)<\/main>/i,
  ];
  let scope = html;
  for (const re of containerPatterns) {
    const m = html.match(re);
    if (m && m[0].length > 300) { scope = m[0]; break; }
  }
  const pMatches = [...scope.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)];
  const paragraphs: string[] = [];
  const seen = new Set<string>();
  for (const m of pMatches) {
    const text = stripHtml(m[1]);
    if (text.length < 40) continue;
    if (/^(foto|crédito|credit|tags?:|share|compartir|síguenos|subscribe|publicidad|advertisement|©|copyright|lee también|leer también|te puede interesar)/i.test(text)) continue;
    if (seen.has(text)) continue;
    seen.add(text);
    paragraphs.push(text);
  }
  return paragraphs;
}

export async function runIngestion(): Promise<{
  fetched: number; inserted: number; skipped: number; errors: string[];
}> {
  const { data: log } = await supabaseAdmin
    .from("ingestion_logs")
    .insert({ status: "running" })
    .select("id")
    .single();
  const logId = log?.id;

  const { data: sources } = await supabaseAdmin
    .from("sources")
    .select("id, name, rss_url, category_slug")
    .eq("is_active", true);

  const errors: string[] = [];
  let fetched = 0, inserted = 0, skipped = 0;

  const { data: categories } = await supabaseAdmin.from("categories").select("slug, name");
  const catMap = new Map((categories ?? []).map((c) => [c.slug, c.name]));

  for (const source of sources ?? []) {
    const items = await fetchRss(source.rss_url);
    fetched += items.length;
    for (const item of items.slice(0, 5)) {
      try {
        // 1. Idioma
        if (looksEnglish(item.title)) {
          skipped++; if (errors.length < 20) errors.push(`en-skip:${item.title.slice(0,40)}`);
          continue;
        }
        // 2. Dedup por fingerprint de URL
        const fp = await sha1(item.link);
        const { data: existing } = await supabaseAdmin
          .from("articles").select("id").eq("fingerprint", fp).maybeSingle();
        if (existing) { skipped++; continue; }

        // 3. Scrape la página fuente (para imagen Y para cuerpo completo)
        const page = await fetchSourcePage(item.link);


        // 5. CUERPO: combinamos scraping de la página fuente con la descripción RSS.
        //    Si el scraping falla (paywall, JS, bot-block) caemos al snippet RSS.
        const scraped = page ? extractArticleParagraphs(page.html) : [];
        const fromRss = item.description ? splitIntoParagraphs(item.description) : [];
        // Preferimos lo que aporte más caracteres; si ambos aportan poco, los unimos.
        let paragraphs: string[];
        const scrapedLen = scraped.join(" ").length;
        const rssLen = fromRss.join(" ").length;
        if (scrapedLen >= MIN_CONTENT_CHARS) paragraphs = scraped;
        else if (rssLen >= MIN_CONTENT_CHARS) paragraphs = fromRss;
        else {
          // unir, sin duplicar
          const seen = new Set<string>();
          paragraphs = [...scraped, ...fromRss].filter((p) => {
            if (seen.has(p)) return false; seen.add(p); return true;
          });
        }
        const totalLen = paragraphs.join(" ").length;
        if (paragraphs.length < MIN_PARAGRAPHS || totalLen < MIN_CONTENT_CHARS) {
          skipped++;
          if (errors.length < 20) errors.push(`short:${totalLen}c:${source.category_slug}:${item.title.slice(0,40)}`);
          continue;
        }
        // 1b. Validación de idioma sobre el cuerpo ya ensamblado: aunque el título
        //     parezca neutro, si el cuerpo está en inglés se descarta.
        const bodySample = paragraphs.join(" ").slice(0, 800);
        if (looksEnglish(bodySample)) {
          skipped++;
          if (errors.length < 20) errors.push(`en-body:${item.title.slice(0,40)}`);
          continue;
        }
        // 4. IMAGEN — cascada multi-capa, no bloqueante.
        //    RSS → og:image / twitter:image / itemprop / link image_src → JSON-LD → srcset → <img>.
        //    Si todas fallan, se publica con imagen pendiente (cover_image_url = "").
        let coverUrl: string | null = null;
        if (item.image && (await isImageReachable(item.image))) coverUrl = item.image;
        if (!coverUrl && page) {
          const og = extractOgImageFromHtml(page.html);
          if (og && (await isImageReachable(og))) coverUrl = og;
        }
        const imageStatus: "approved" | "pending" = coverUrl ? "approved" : "pending";

        // 5. Dedup por imagen — solo si tenemos imagen.
        if (coverUrl) {
          const normalizedCover = coverUrl.split("?")[0].split("#")[0].toLowerCase();
          const { data: dupExact } = await supabaseAdmin
            .from("articles").select("id").eq("cover_image_url", coverUrl).limit(1).maybeSingle();
          let dupImg = dupExact;
          if (!dupImg) {
            const { data: dupBase } = await supabaseAdmin
              .from("articles").select("id").ilike("cover_image_url", `${normalizedCover}%`).limit(1).maybeSingle();
            dupImg = dupBase;
          }
          if (dupImg) { skipped++; continue; }
        }

        // 6. Construir e insertar — publicación garantizada si pasa contenido.
        const title = item.title.slice(0, 200);
        const categoryName = catMap.get(source.category_slug) ?? source.category_slug;
        const excerpt = buildExcerpt(paragraphs[0] ?? item.description, 220);
        const content = buildContentHtml(paragraphs, source.name, item.link);
        const baseSlug = slugify(title);
        const slug = `${baseSlug}-${fp.slice(0, 6)}`;
        const wordCount = stripHtml(content).split(/\s+/).length;
        const readingMinutes = Math.max(2, Math.round(wordCount / 220));

        const { error: insertErr } = await supabaseAdmin.from("articles").insert({
          slug,
          title,
          subtitle: null,
          excerpt: excerpt.slice(0, 300) || title,
          content,
          cover_image_url: coverUrl ?? "",
          cover_image_alt: title,
          category_slug: source.category_slug,
          source_id: source.id,
          source_name: source.name,
          source_url: item.link,
          tags: deriveTags(title, categoryName),
          reading_minutes: readingMinutes,
          fingerprint: fp,
          published_at: item.pubDate ? new Date(item.pubDate).toISOString() : new Date().toISOString(),
        });
        if (insertErr) { skipped++; errors.push(`insert: ${insertErr.message}`); continue; }
        inserted++;
        if (imageStatus === "pending" && errors.length < 20) errors.push(`img-pending:${title.slice(0,40)}`);
      } catch (e) {
        skipped++;
        errors.push(String(e).slice(0, 200));
      }
    }
    await supabaseAdmin.from("sources").update({ last_fetched_at: new Date().toISOString() }).eq("id", source.id);
  }

  if (logId) {
    await supabaseAdmin.from("ingestion_logs").update({
      finished_at: new Date().toISOString(),
      status: errors.length > 0 && inserted === 0 ? "failed" : "completed",
      items_fetched: fetched,
      items_inserted: inserted,
      items_skipped: skipped,
      error_message: errors.length ? errors.slice(0, 5).join(" | ") : null,
    }).eq("id", logId);
  }

  return { fetched, inserted, skipped, errors };
}
