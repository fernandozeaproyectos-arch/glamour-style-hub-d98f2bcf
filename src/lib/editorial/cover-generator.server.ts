/**
 * Generador de portadas únicas con Lovable AI.
 *
 * Cada artículo recibe una imagen totalmente original (modelo
 * google/gemini-2.5-flash-image-preview) que se sube al bucket público
 * `article-covers` y se devuelve como URL firmada pública. El nombre del
 * objeto incluye un sufijo aleatorio para garantizar que la URL nunca se
 * repita entre noticias.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const MODEL = "google/gemini-2.5-flash-image-preview";
const BUCKET = "article-covers";

interface GenInput {
  title: string;
  categorySlug: string;
  tags?: string[];
}

function buildPrompt({ title, categorySlug, tags = [] }: GenInput): string {
  const styleByCategory: Record<string, string> = {
    moda: "editorial high-fashion runway photography, Vogue cover style, dramatic studio lighting, couture garments, elegant composition",
    belleza: "luxury beauty editorial photography, glossy magazine cover, soft cinematic light, premium skincare and makeup mood",
    celebridades: "celebrity portrait editorial photography, Vanity Fair style, cinematic dramatic light, polished glamour",
    glamour: "lifestyle luxury editorial photography, golden hour, refined aesthetic, sophisticated mood",
    turismo: "travel editorial photography, Conde Nast Traveler style, breathtaking destination, cinematic light",
    certamenes: "beauty pageant editorial photography, crowned queen on stage with elegant gown, sparkling crown, regal cinematic lighting",
  };
  const style = styleByCategory[categorySlug] ?? "editorial fashion magazine photography, premium cinematic lighting";
  const tagLine = tags.slice(0, 4).join(", ");
  return [
    `Editorial magazine cover image for the article: "${title}".`,
    `Visual concept: ${style}.`,
    tagLine ? `Subject details: ${tagLine}.` : "",
    "Composition: vertical, no text, no logos, no watermarks, no captions. Cinematic photography only.",
    "Ultra high quality, ultra detailed, 35mm, depth of field, color graded.",
  ].filter(Boolean).join(" ");
}

function dataUrlToBytes(dataUrl: string): { bytes: Uint8Array; contentType: string } | null {
  const m = /^data:(image\/[a-z0-9+.-]+);base64,(.+)$/i.exec(dataUrl);
  if (!m) return null;
  const contentType = m[1];
  const b64 = m[2];
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { bytes, contentType };
}

function extFor(ct: string): string {
  if (/png/i.test(ct)) return "png";
  if (/webp/i.test(ct)) return "webp";
  return "jpg";
}

function randSlug(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

export async function generateUniqueArticleCover(input: GenInput): Promise<string | null> {
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) return null;

  try {
    const resp = await fetch(GATEWAY_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: MODEL,
        modalities: ["image", "text"],
        messages: [{ role: "user", content: buildPrompt(input) }],
      }),
      signal: AbortSignal.timeout(45_000),
    });
    if (!resp.ok) return null;
    const json: any = await resp.json();
    const dataUrl: string | undefined =
      json?.choices?.[0]?.message?.images?.[0]?.image_url?.url ??
      json?.choices?.[0]?.message?.images?.[0]?.url;
    if (!dataUrl) return null;

    const decoded = dataUrlToBytes(dataUrl);
    if (!decoded) return null;

    const filename = `${input.categorySlug}/${Date.now()}-${randSlug()}.${extFor(decoded.contentType)}`;
    const { error: upErr } = await supabaseAdmin.storage
      .from(BUCKET)
      .upload(filename, decoded.bytes, {
        contentType: decoded.contentType,
        cacheControl: "31536000",
        upsert: false,
      });
    if (upErr) return null;

    const { data: pub } = supabaseAdmin.storage.from(BUCKET).getPublicUrl(filename);
    return pub?.publicUrl ?? null;
  } catch {
    return null;
  }
}
