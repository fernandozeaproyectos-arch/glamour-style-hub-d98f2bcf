/**
 * Proxy/normalizador de miniatura Open Graph.
 *
 * WhatsApp (y en menor medida Facebook, Telegram y LinkedIn) sólo genera
 * previsualización cuando la imagen cumple TODAS estas condiciones:
 *   · misma URL declarada en og:image, sin querystring con tokens efímeros,
 *   · Content-Type real image/jpeg o image/png (WebP y AVIF NO se renderizan),
 *   · peso pequeño (WhatsApp descarta por encima de ~600 KB; usamos <150 KB),
 *   · dimensiones que coincidan con og:image:width/height (1200 × 630).
 *
 * Antes servíamos los bytes crudos del medio original: llegaban PNG de 2 MB,
 * WebP o imágenes de proporción arbitraria, y WhatsApp las descartaba. Ahora
 * SIEMPRE transcodificamos a JPEG 1200 × 630 antes de responder.
 */
import { createFileRoute } from "@tanstack/react-router";

const SITE = "https://glamouryestilo.com";

// Fallback corporativo si absolutamente nada más funciona (nunca apuntar a
// este mismo endpoint: provocaría una petición recursiva).
const DEFAULT_IMAGE = `${SITE}/og-default.jpg`;

const MAX_RAW_BYTES = 600 * 1024;

function absolute(url: string): string {
  const raw = url.trim();
  if (/^https?:\/\//i.test(raw)) return raw;
  if (raw.startsWith("//")) return `https:${raw}`;
  return `${SITE}${raw.startsWith("/") ? "" : "/"}${raw}`;
}

async function resolveImageUrl(slugRaw: string): Promise<string> {
  const slug = decodeURIComponent(slugRaw).replace(/\.jpe?g$/i, "");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  // 1) Artículo
  const { data: article } = await supabaseAdmin
    .from("articles")
    .select("id, cover_image_url")
    .eq("slug", slug)
    .eq("is_published", true)
    .maybeSingle();
  if (article?.cover_image_url) {
    const { managedCoverId, coverUrl } = await import("@/lib/covers/policy");
    const id = managedCoverId(article.cover_image_url);
    return id ? `${coverUrl(id)}/share.jpg` : `${SITE}/api/public/cover-for/article/${article.id}`;
  }

  // 2) Personalidad
  const { data: person } = await supabaseAdmin
    .from("personalities")
    .select("cover_image_url")
    .eq("slug", slug)
    .maybeSingle();
  if (person?.cover_image_url) return absolute(person.cover_image_url);

  // 3) Edición de la revista
  const { data: edition } = await supabaseAdmin
    .from("magazine_editions")
    .select("cover_image_url")
    .eq("slug", slug)
    .maybeSingle();
  if (edition?.cover_image_url) return absolute(edition.cover_image_url);

  return DEFAULT_IMAGE;
}

/**
 * Normaliza cualquier imagen (WebP, AVIF, PNG pesado, proporción vertical)
 * a un JPEG 1200 × 630 recortado al centro, con peso apto para WhatsApp.
 */
function normalizerUrl(target: string): string {
  const q = new URLSearchParams({
    url: target,
    w: "1200",
    h: "630",
    fit: "cover",
    a: "attention",
    output: "jpg",
    q: "82",
    n: "-1",
  });
  return `https://images.weserv.nl/?${q.toString()}`;
}

/**
 * Las portadas subidas desde el panel viven en un bucket privado y se guardan
 * como URL firmada (`/storage/v1/object/sign/<bucket>/<path>?token=`). Los
 * redimensionadores externos rechazan esas URLs (404) y por eso la miniatura
 * caía al logo corporativo. Solución: volver a firmar la ruta pidiendo a
 * Storage la transformación a 1200 × 630 JPEG, que sí sirve la imagen real
 * con un peso apto para WhatsApp.
 */
async function supabaseTransformUrl(target: string): Promise<string | null> {
  const m = target.match(/\/storage\/v1\/object\/(?:sign|public)\/([^/]+)\/([^?]+)/);
  if (!m) return null;
  const bucket = decodeURIComponent(m[1]!);
  const path = decodeURIComponent(m[2]!);
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin.storage.from(bucket).createSignedUrl(path, 3600, {
      transform: { width: 1200, height: 630, resize: "cover", quality: 75 },
    });
    return data?.signedUrl ?? null;
  } catch {
    return null;
  }
}

function jpegResponse(body: BodyInit, cache = 86400): Response {
  return new Response(body, {
    status: 200,
    headers: {
      "content-type": "image/jpeg",
      "cache-control": `public, max-age=${cache}, s-maxage=${cache}, stale-while-revalidate=604800`,
    },
  });
}

async function fetchJpeg(url: string, ua: string): Promise<Response | null> {
  try {
    const res = await fetch(url, {
      headers: { "user-agent": ua, accept: "image/jpeg,image/*" },
      signal: AbortSignal.timeout(9000),
      redirect: "follow",
    });
    const type = (res.headers.get("content-type") ?? "").toLowerCase();
    if (!res.ok || !res.body || !type.startsWith("image/jpeg")) return null;
    return jpegResponse(res.body);
  } catch {
    return null;
  }
}

async function fetchNormalized(target: string): Promise<Response | null> {
  const viaStorage = await supabaseTransformUrl(target);
  if (viaStorage) {
    const res = await fetchJpeg(viaStorage, "GlamouryEstiloOGProxy/2.0");
    if (res) return res;
  }
  return fetchJpeg(normalizerUrl(target), "GlamouryEstiloOGProxy/2.0");
}

/** Último recurso: bytes originales, sólo si ya son JPEG/PNG y son ligeros. */
async function fetchRaw(target: string): Promise<Response | null> {
  try {
    const res = await fetch(target, {
      headers: {
        "user-agent":
          "Mozilla/5.0 (compatible; GlamourYEstiloBot/1.0; +https://glamouryestilo.com)",
        accept: "image/jpeg,image/png,*/*",
      },
      signal: AbortSignal.timeout(9000),
    });
    const type = (res.headers.get("content-type") ?? "").toLowerCase().split(";")[0].trim();
    if (!res.ok || (type !== "image/jpeg" && type !== "image/png")) return null;
    const buf = await res.arrayBuffer();
    if (buf.byteLength === 0 || buf.byteLength > MAX_RAW_BYTES) return null;
    return new Response(buf, {
      status: 200,
      headers: {
        "content-type": type,
        "cache-control": "public, max-age=3600, s-maxage=3600",
      },
    });
  } catch {
    return null;
  }
}

async function serve(target: string): Promise<Response> {
  if (/\/api\/public\/covers\/[a-f0-9]{64}\/share\.jpg$/.test(target)) {
    const own = await fetchRaw(target);
    if (own) return own;
  }
  return (
    (await fetchNormalized(target)) ??
    (await fetchRaw(target)) ??
    (await fetchNormalized(DEFAULT_IMAGE)) ??
    new Response("Image unavailable", { status: 502 })
  );
}

export const Route = createFileRoute("/api/public/og/$slug.jpg")({
  server: {
    handlers: {
      GET: async ({ params }: { params: Record<string, string> }) => {
        const slug = params.slug ?? params["slug.jpg"] ?? "";
        try {
          return await serve(await resolveImageUrl(slug));
        } catch {
          return await serve(DEFAULT_IMAGE);
        }
      },
      HEAD: async ({ params }: { params: Record<string, string> }) => {
        const slug = params.slug ?? params["slug.jpg"] ?? "";
        try {
          const res = await serve(await resolveImageUrl(slug));
          return new Response(null, { status: res.status, headers: res.headers });
        } catch {
          return new Response(null, { status: 502 });
        }
      },
    },
  },
});
