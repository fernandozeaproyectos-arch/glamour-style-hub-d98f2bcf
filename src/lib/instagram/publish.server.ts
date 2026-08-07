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

async function igContainerStatus(containerId: string, token: string): Promise<string> {
  const res = await fetch(
    `${IG_API}/${containerId}?fields=status_code&access_token=${encodeURIComponent(token)}`,
  );
  const json = (await res.json().catch(() => ({}))) as { status_code?: string };
  return json.status_code ?? "";
}

/** Publica una imagen ya renderizada. Devuelve el id del medio publicado. */
export async function publishImageToInstagram(imageUrl: string, caption: string): Promise<string> {
  const token = igToken();
  const accountId = await igAccountId(token);
  const container = await igPost(`${accountId}/media`, { image_url: imageUrl, caption }, token);
  if (!container.id) throw new Error("Instagram no devolvió un contenedor de medios.");

  // Aunque sea una imagen, el contenedor debe estar FINISHED antes de publicar.
  // Publicar demasiado pronto devuelve "Media ID is not available".
  for (let i = 0; i < 20; i++) {
    const status = await igContainerStatus(container.id, token);
    if (status === "FINISHED") break;
    if (status === "ERROR" || status === "EXPIRED") {
      throw new Error(`Instagram no pudo procesar la imagen (${status}).`);
    }
    await new Promise((r) => setTimeout(r, 3000));
  }

  // Reintentos cortos: la propagación del contenedor puede tardar unos segundos.
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const published = await igPost(`${accountId}/media_publish`, { creation_id: container.id }, token);
      if (published.id) return published.id;
      lastError = new Error("Instagram no devolvió el id del medio publicado.");
    } catch (e) {
      lastError = e;
      const message = e instanceof Error ? e.message : String(e);
      if (!/not available|not ready|try again|transient/i.test(message)) throw e;
    }
    await new Promise((r) => setTimeout(r, 4000));
  }
  throw lastError instanceof Error ? lastError : new Error("Instagram no pudo publicar el medio.");
}


export function renderedPublicUrl(postId: string): string {
  return `${SITE_ORIGIN}/api/public/ig/${postId}.jpg`;
}

/** Publica una Historia (9:16) ya renderizada. Devuelve el id del medio. */
export async function publishStoryToInstagram(imageUrl: string): Promise<string> {
  const token = igToken();
  const accountId = await igAccountId(token);
  const container = await igPost(
    `${accountId}/media`,
    { image_url: imageUrl, media_type: "STORIES" },
    token,
  );
  if (!container.id) throw new Error("Instagram no devolvió un contenedor de historia.");

  for (let i = 0; i < 20; i++) {
    const status = await igContainerStatus(container.id, token);
    if (status === "FINISHED") break;
    if (status === "ERROR" || status === "EXPIRED") {
      throw new Error(`Instagram no pudo procesar la historia (${status}).`);
    }
    await new Promise((r) => setTimeout(r, 3000));
  }

  const published = await igPost(`${accountId}/media_publish`, { creation_id: container.id }, token);
  if (!published.id) throw new Error("Instagram no devolvió el id de la historia publicada.");
  return published.id;
}

export function storyPublicUrl(postId: string): string {
  return `${SITE_ORIGIN}/api/public/ig/story/${postId}.jpg`;
}
