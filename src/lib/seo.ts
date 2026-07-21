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
 * Devuelve una URL absoluta apta para `og:image` / `twitter:image`.
 * Si la imagen provista no es válida se usa la miniatura corporativa por
 * defecto para que SIEMPRE haya preview al compartir.
 */
export function toShareImage(input: string | null | undefined): string {
  const abs = toAbsoluteUrl(input);
  return abs || DEFAULT_SHARE_IMAGE;
}

/**
 * URL estable en nuestro propio dominio para el proxy de portadas.
 * Facebook, WhatsApp, Twitter, LinkedIn y Telegram cachean por URL y
 * validan mejor imágenes servidas desde el mismo host que la página que
 * comparten (sin querystrings con tokens efímeros). El endpoint
 * `/api/public/og/<slug>.jpg` resuelve la portada real y la sirve.
 */
export function articleShareImageUrl(slug: string): string {
  return `${SITE_URL}/api/public/og/${encodeURIComponent(slug)}.jpg`;
}



export function absoluteRouteUrl(path: string): string {
  if (!path.startsWith("/")) path = `/${path}`;
  return `${SITE_URL}${path}`;
}
