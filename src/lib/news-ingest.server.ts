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

async function isImageReachable(url: string): Promise<boolean> {
  // Accept any well-formed http(s) URL; many CDNs block HEAD requests.
  // Try a GET with range so we don't download the full image.
  try {
    if (!/^https?:\/\//i.test(url)) return false;
    const res = await fetch(url, {
      method: "GET",
      headers: { Range: "bytes=0-1024", "User-Agent": "Mozilla/5.0 GlamourEstiloBot" },
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok || res.status === 206) return true;
    return false;
  } catch { return false; }
}

export async function runIngestion(): Promise<{
  fetched: number; inserted: number; skipped: number; errors: string[];
}> {
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) throw new Error("LOVABLE_API_KEY is not configured");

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
    // limit to 3 per source per run to control cost
    for (const item of items.slice(0, 3)) {
      try {
        const fp = await sha1(item.link);
        const { data: existing } = await supabaseAdmin
          .from("articles").select("id").eq("fingerprint", fp).maybeSingle();
        if (existing) { skipped++; continue; }

        const rewritten = await rewriteWithAI(apiKey, item, catMap.get(source.category_slug) ?? source.category_slug);
        if (!rewritten) { skipped++; errors.push(`rewrite failed: ${item.title.slice(0, 60)}`); continue; }

        // Cover image: use source's if reachable, else generate
        let coverUrl: string | null = null;
        if (item.image && (await isImageReachable(item.image))) {
          coverUrl = item.image;
        } else {
          coverUrl = await generateCoverImage(apiKey, rewritten.image_prompt);
        }
        if (!coverUrl) { skipped++; errors.push(`no cover: ${rewritten.title.slice(0, 60)}`); continue; }

        const baseSlug = slugify(rewritten.title);
        const slug = `${baseSlug}-${fp.slice(0, 6)}`;
        const wordCount = stripHtml(rewritten.content).split(/\s+/).length;
        const readingMinutes = Math.max(2, Math.round(wordCount / 220));

        const { error: insertErr } = await supabaseAdmin.from("articles").insert({
          slug,
          title: rewritten.title.slice(0, 200),
          subtitle: rewritten.subtitle?.slice(0, 250) ?? null,
          excerpt: rewritten.excerpt.slice(0, 300),
          content: rewritten.content,
          cover_image_url: coverUrl,
          cover_image_alt: rewritten.title,
          category_slug: source.category_slug,
          source_id: source.id,
          source_name: source.name,
          source_url: item.link,
          tags: rewritten.tags?.slice(0, 8) ?? [],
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
