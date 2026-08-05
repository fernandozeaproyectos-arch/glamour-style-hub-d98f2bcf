/**
 * Publicación en Instagram (Instagram API with Instagram Login).
 * La imagen renderizada vive en un bucket privado y se sirve públicamente
 * a través de /api/public/ig/<id>.jpg para que Instagram pueda descargarla.
 */
const IG_API = "https://graph.instagram.com/v23.0";

export const SITE_ORIGIN = "https://glamouryestilo.com";

function igToken(): string {
  const token = process.env["IG_ACCESS_TOKEN"]?.trim();
  if (!token) throw new Error("Instagram no está configurado: falta IG_ACCESS_TOKEN.");
  return token;
}

async function igAccountId(token: string): Promise<string> {
  const res = await fetch(`${IG_API}/me?fields=id,username&access_token=${encodeURIComponent(token)}`);
  const json = (await res.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
  if (json.id) return json.id;
  const fallback = process.env["IG_BUSINESS_ACCOUNT_ID"]?.trim();
  if (fallback) return fallback;
  throw new Error(
    `No se pudo resolver la cuenta de Instagram: ${json.error?.message ?? `HTTP ${res.status}`}`,
  );
}

async function igPost(path: string, params: Record<string, string>, token: string) {
  const res = await fetch(`${IG_API}/${path}`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ ...params, access_token: token }),
  });
  const json = (await res.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
  if (!res.ok || json.error) {
    throw new Error(`Instagram API: ${json.error?.message ?? `HTTP ${res.status}`}`);
  }
  return json;
}

/** Publica una imagen ya renderizada. Devuelve el id del medio publicado. */
export async function publishImageToInstagram(imageUrl: string, caption: string): Promise<string> {
  const token = igToken();
  const accountId = await igAccountId(token);
  const container = await igPost(`${accountId}/media`, { image_url: imageUrl, caption }, token);
  if (!container.id) throw new Error("Instagram no devolvió un contenedor de medios.");
  const published = await igPost(`${accountId}/media_publish`, { creation_id: container.id }, token);
  if (!published.id) throw new Error("Instagram no devolvió el id del medio publicado.");
  return published.id;
}

export function renderedPublicUrl(postId: string): string {
  return `${SITE_ORIGIN}/api/public/ig/${postId}.jpg`;
}
