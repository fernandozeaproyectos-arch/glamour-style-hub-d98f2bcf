/**
 * Utilidades SEO / Open Graph.
 * Las redes sociales (Facebook, WhatsApp, Twitter/X, LinkedIn, Telegram, iMessage)
 * exigen URLs absolutas y con protocolo para las miniaturas (`og:image` /
 * `twitter:image`). Cualquier ruta relativa (`/__l5e/...`, `/assets/...`) se
 * ignora silenciosamente, por eso centralizamos aquí la conversión.
 */

export const SITE_URL = "https://glamouryestilo.com";

export const DEFAULT_SHARE_IMAGE =
  "https://storage.googleapis.com/gpt-engineer-file-uploads/b3Z8moyjIvOo6jtHPVmhPjrJ5sm1/social-images/social-1779997664077-WhatsApp_Image_2026-05-27_at_12.48.08_AM.webp";

export function toAbsoluteUrl(input: string | null | undefined, base: string = SITE_URL): string {
  const raw = (input ?? "").trim();
  if (!raw) return "";
  if (/^https?:\/\//i.test(raw)) return raw;
  if (raw.startsWith("//")) return `https:${raw}`;
  if (raw.startsWith("/")) return `${base}${raw}`;
  return `${base}/${raw}`;
}

/**
 * Convierte una URL firmada de Supabase Storage a su equivalente público.
 * Facebook, WhatsApp y otros crawlers sociales rechazan/ignoran URLs con
 * `?token=...` porque las tratan como enlaces privados o efímeros, y por
 * eso la miniatura no aparece al compartir. La versión `/object/public/`
 * del bucket sí es cacheable, sin querystring y apta para OpenGraph.
 */
export function normalizeSocialImageUrl(url: string): string {
  if (!url) return url;
  // /storage/v1/object/sign/<bucket>/<path>?token=... → /storage/v1/object/public/<bucket>/<path>
  const signed = url.match(/^(https?:\/\/[^/]+)\/storage\/v1\/object\/sign\/([^?]+)/i);
  if (signed) return `${signed[1]}/storage/v1/object/public/${signed[2]}`;
  // Quita querystrings ruidosos (tokens, firmas) que rompen la validación de FB.
  try {
    const u = new URL(url);
    if (u.searchParams.has("token")) {
      u.search = "";
      return u.toString();
    }
  } catch {
    /* noop */
  }
  return url;
}

/**
 * Devuelve una URL absoluta apta para `og:image` / `twitter:image`.
 * Si la imagen provista no es válida se usa la miniatura corporativa por
 * defecto para que SIEMPRE haya preview al compartir.
 */
export function toShareImage(input: string | null | undefined): string {
  const abs = toAbsoluteUrl(input);
  if (!abs) return DEFAULT_SHARE_IMAGE;
  return normalizeSocialImageUrl(abs);
}


export function absoluteRouteUrl(path: string): string {
  if (!path.startsWith("/")) path = `/${path}`;
  return `${SITE_URL}${path}`;
}
