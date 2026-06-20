/**
 * News ingestion engine.
 * - Fetches RSS feeds from `sources` table
 * - Deduplicates by URL fingerprint
 * - Rewrites article via Lovable AI (original Spanish prose)
 * - Generates a fashion-editorial cover image via Lovable AI when source has none
 * - Inserts into `articles` table
 *
 * Cover image is MANDATORY: an article will not be inserted if image generation fails twice.
 */
import { XMLParser } from "fast-xml-parser";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const AI_GATEWAY = "https://ai.gateway.lovable.dev/v1";
const TEXT_MODEL = "google/gemini-2.5-flash";
const IMAGE_MODEL = "google/gemini-2.5-flash-image";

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
  // common RSS image fields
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
        description: stripHtml(String(fullContent)).slice(0, 4000),
        pubDate: String(it.pubDate ?? it.published ?? ""),
        image: extractImage(it) ?? (String(fullContent).match(/<img[^>]+src=["']([^"']+)["']/i)?.[1] ?? null),
      };
    }).filter((i) => i.title && i.link);
  } catch (e) {
    console.error("RSS fetch failed", url, e);
    return [];
  }
}

interface RewrittenArticle {
  title: string;
  subtitle: string;
  excerpt: string;
  content: string;
  tags: string[];
  image_prompt: string;
}

async function rewriteWithAI(
  apiKey: string,
  source: RssItem,
  categoryName: string
): Promise<RewrittenArticle | null> {
  const system = `Eres redactor jefe de Glamour & Estilo, una revista digital de lujo en español (estilo Vogue / Harper's Bazaar).
Reescribes noticias en español neutro, con prosa elegante, editorial, evocativa pero informativa.
Nunca copias el texto original; lo reinterpretas con voz propia.
Devuelves SIEMPRE JSON válido con las claves: title, subtitle, excerpt, content, tags, image_prompt.
- title: máximo 90 caracteres, atractivo, con palabras clave SEO
- subtitle: bajada de 1 línea, 120-160 caracteres
- excerpt: 2 frases, 160-220 caracteres, perfecto para meta description
- content: 4 a 6 párrafos en HTML simple (solo <p>, <h2>, <blockquote>), 500-800 palabras, en español de calidad
- tags: array de 4-6 etiquetas relevantes en español
- image_prompt: prompt en inglés para generar una foto editorial fashion-magazine cuadrada 4:5 que ilustre la noticia. Estética Vogue, iluminación cinematográfica, alta moda, sin texto ni logos.`;

  const user = `Categoría: ${categoryName}
Fuente: ${source.title}
Resumen original: ${source.description.slice(0, 1200)}

Reescribe esta noticia para Glamour & Estilo y devuelve solo el JSON.`;

  try {
    const res = await fetch(`${AI_GATEWAY}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: TEXT_MODEL,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        response_format: { type: "json_object" },
      }),
      signal: AbortSignal.timeout(45000),
    });

    if (!res.ok) {
      console.error("AI rewrite failed", res.status, await res.text());
      return null;
    }
    const json = await res.json() as { choices?: { message?: { content?: string } }[] };
    const text = json.choices?.[0]?.message?.content ?? "";
    // Extract first {...} block in case the model wraps with prose or fences
    const match = text.match(/\{[\s\S]*\}/);
    const cleaned = (match ? match[0] : text).trim();
    const parsed = JSON.parse(cleaned) as RewrittenArticle;
    if (!parsed.title || !parsed.content) return null;
    return parsed;
  } catch (e) {
    console.error("AI rewrite exception", e);
    return null;
  }
}

async function generateCoverImage(apiKey: string, prompt: string): Promise<string | null> {
  // Use Lovable AI Gateway (Gemini image model) — returns base64 image
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(`${AI_GATEWAY}/images/generations`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: IMAGE_MODEL,
          prompt: `${prompt}. Editorial fashion magazine photograph, Vogue style, cinematic lighting, high-end, luxurious, sophisticated. No text, no watermarks, no logos.`,
          size: "1024x1280",
        }),
        signal: AbortSignal.timeout(60000),
      });
      if (!res.ok) {
        console.error("Image gen failed", res.status, (await res.text()).slice(0, 200));
        continue;
      }
      const json = await res.json() as { data?: { b64_json?: string; url?: string }[] };
      const item = json.data?.[0];
      if (item?.url) return item.url;
      if (item?.b64_json) {
        // Upload to Supabase Storage
        const bytes = Uint8Array.from(atob(item.b64_json), (c) => c.charCodeAt(0));
        const path = `covers/${crypto.randomUUID()}.png`;
        const { error } = await supabaseAdmin.storage
          .from("article-covers")
          .upload(path, bytes, { contentType: "image/png", upsert: false });
        if (error) {
          console.error("Storage upload failed", error);
          continue;
        }
        const { data: pub } = supabaseAdmin.storage.from("article-covers").getPublicUrl(path);
        return pub.publicUrl;
      }
    } catch (e) {
      console.error("Image gen exception", e);
    }
  }
  return null;
}

// Hosts/patterns that indicate a generic stock image — never use as official cover
const STOCK_HOST_RE = /(images\.unsplash\.com|images\.pexels\.com|pixabay\.com|istockphoto\.com|gettyimages\.|shutterstock\.com|stock\.adobe\.com)/i;

async function isImageReachable(url: string): Promise<boolean> {
  // Reject stock-photo CDNs outright — we only want imagery from the official source.
  try {
    if (!/^https?:\/\//i.test(url)) return false;
    if (STOCK_HOST_RE.test(url)) return false;
    const res = await fetch(url, {
      method: "GET",
      headers: { Range: "bytes=0-1024", "User-Agent": "Mozilla/5.0 GlamourEstiloBot" },
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok || res.status === 206) return true;
    return false;
  } catch { return false; }
}


function buildExcerpt(text: string, max = 220): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const lastDot = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "), cut.lastIndexOf("! "));
  return (lastDot > 80 ? cut.slice(0, lastDot + 1) : cut).trim() + "…";
}

function buildContentHtml(item: RssItem, sourceName: string): string {
  const text = item.description || "";
  const sentences = text.split(/(?<=[\.\!\?])\s+(?=[A-ZÁÉÍÓÚÑ¿¡])/);
  const paragraphs: string[] = [];
  for (let i = 0; i < sentences.length; i += 3) {
    paragraphs.push(sentences.slice(i, i + 3).join(" ").trim());
  }
  const body = paragraphs.filter(Boolean).map((p) => `<p>${p}</p>`).join("\n");
  const footer = `<p><em>Información reportada originalmente por ${sourceName}. <a href="${item.link}" target="_blank" rel="noopener noreferrer">Leer la nota completa en la fuente original</a>.</em></p>`;
  return body + "\n" + footer;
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

const FALLBACK_POOL: Record<string, string[]> = {
  belleza: [
    "https://images.unsplash.com/photo-1522335789203-aaa01eea8e4d?w=1400&q=80",
    "https://images.unsplash.com/photo-1487412947147-5cebf100ffc2?w=1400&q=80",
    "https://images.unsplash.com/photo-1503185912284-5271ff81b9a8?w=1400&q=80",
    "https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=1400&q=80",
    "https://images.unsplash.com/photo-1571781926291-c477ebfd024b?w=1400&q=80",
  ],
  celebridades: [
    "https://images.unsplash.com/photo-1522327646852-4e28586a40dd?w=1400&q=80",
    "https://images.unsplash.com/photo-1492447166138-50c3889fccb1?w=1400&q=80",
    "https://images.unsplash.com/photo-1496440737103-cd596325d314?w=1400&q=80",
    "https://images.unsplash.com/photo-1485178575877-1a13bf489dfe?w=1400&q=80",
  ],
  certamenes: [
    "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=1400&q=80",
    "https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?w=1400&q=80",
    "https://images.unsplash.com/photo-1605497788044-5a32c7078486?w=1400&q=80",
    "https://images.unsplash.com/photo-1594744803329-e58b31de8bf5?w=1400&q=80",
    "https://images.unsplash.com/photo-1492106087820-71f1a00d2b11?w=1400&q=80",
    "https://images.unsplash.com/photo-1551803091-e20673f15770?w=1400&q=80",
    "https://images.unsplash.com/photo-1469334031218-e382a71b716b?w=1400&q=80",
    "https://images.unsplash.com/photo-1529139574466-a303027c1d8b?w=1400&q=80",
    "https://images.unsplash.com/photo-1554080353-a576cf803bda?w=1400&q=80",
    "https://images.unsplash.com/photo-1612722432474-b971cdcea546?w=1400&q=80",
  ],
  glamour: [
    "https://images.unsplash.com/photo-1492707892479-7bc8d5a4ee93?w=1400&q=80",
    "https://images.unsplash.com/photo-1469371670807-013ccf25f16a?w=1400&q=80",
    "https://images.unsplash.com/photo-1509631179647-0177331693ae?w=1400&q=80",
    "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=1400&q=80",
  ],
  moda: [
    "https://images.unsplash.com/photo-1483985988355-763728e1935b?w=1400&q=80",
    "https://images.unsplash.com/photo-1490725263030-1f0521cec8ec?w=1400&q=80",
    "https://images.unsplash.com/photo-1485518882345-15568b007407?w=1400&q=80",
    "https://images.unsplash.com/photo-1539109136881-3be0616acf4b?w=1400&q=80",
    "https://images.unsplash.com/photo-1558769132-cb1aea458c5e?w=1400&q=80",
  ],
  turismo: [
    "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1400&q=80",
    "https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?w=1400&q=80",
    "https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?w=1400&q=80",
  ],
};

function fallbackCover(category: string, fingerprint: string): string {
  const pool = FALLBACK_POOL[category] ?? FALLBACK_POOL.glamour;
  const idx = parseInt(fingerprint.slice(0, 8), 16) % pool.length;
  return pool[idx];
}

async function resolveFinalUrl(url: string): Promise<string> {
  try {
    if (!/news\.google\.com/i.test(url)) return url;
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

async function fetchOgImage(url: string): Promise<string | null> {
  try {
    const finalUrl = await resolveFinalUrl(url);
    const res = await fetch(finalUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml",
        "Accept-Language": "es-MX,es;q=0.9,en;q=0.5",
      },
      signal: AbortSignal.timeout(12000),
      redirect: "follow",
    });
    if (!res.ok) return null;
    const html = (await res.text()).slice(0, 400000);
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
    const imgs = [...html.matchAll(/<img[^>]+src=["']([^"']+)["']/gi)];
    for (const m of imgs) {
      const src = m[1];
      if (/^https?:\/\//i.test(src) && !/(logo|sprite|icon|avatar|1x1|pixel|blank|placeholder)/i.test(src)) {
        return src.replace(/&amp;/g, "&");
      }
    }
    return null;
  } catch { return null; }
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

  const { data: categories } = await supabaseAdmin
    .from("categories").select("slug, name");
  const catMap = new Map((categories ?? []).map((c) => [c.slug, c.name]));

  for (const source of sources ?? []) {
    const items = await fetchRss(source.rss_url);
    fetched += items.length;
    for (const item of items.slice(0, 5)) {
      try {
        const fp = await sha1(item.link);
        const { data: existing } = await supabaseAdmin
          .from("articles").select("id").eq("fingerprint", fp).maybeSingle();
        if (existing) { skipped++; if (errors.length < 10) errors.push(`dup-fp:${item.title.slice(0,40)}`); continue; }

        let coverUrl: string | null = null;
        if (item.image && (await isImageReachable(item.image))) {
          coverUrl = item.image;
        }
        if (!coverUrl) {
          const og = await fetchOgImage(item.link);
          if (og && (await isImageReachable(og))) coverUrl = og;
        }

        // Strict requirement: only use real images from the official source.
        // No generic fallback pool — skip the article if no real cover image is available.
        if (!coverUrl) {
          skipped++;
          if (errors.length < 10) errors.push(`no-official-image:${item.title.slice(0, 40)}`);
          continue;
        }

        // Normalize URL for dedup (strip query string + fragment) to catch CDN variants
        const normalizedCover = coverUrl.split("?")[0].split("#")[0].toLowerCase();

        // Strict dedup: exact URL match, then normalized base-path match (catches CDN/query variants)
        const { data: dupExact } = await supabaseAdmin
          .from("articles").select("id").eq("cover_image_url", coverUrl).limit(1).maybeSingle();
        let dupImg = dupExact;
        if (!dupImg) {
          const { data: dupBase } = await supabaseAdmin
            .from("articles").select("id").ilike("cover_image_url", `${normalizedCover}%`).limit(1).maybeSingle();
          dupImg = dupBase;
        }
        if (dupImg) {
          skipped++;
          if (errors.length < 10) errors.push(`dup-img:${item.title.slice(0, 40)}`);
          continue;
        }



        const title = item.title.slice(0, 200);
        const categoryName = catMap.get(source.category_slug) ?? source.category_slug;
        const excerpt = buildExcerpt(item.description, 220);
        const content = buildContentHtml(item, source.name);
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
          cover_image_url: coverUrl,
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
