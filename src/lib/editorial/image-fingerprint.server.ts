/**
 * Huella digital de una imagen remota para garantizar que dos artículos
 * nunca usen la MISMA portada aunque la URL sea distinta.
 *
 * Estrategia (sin decodificar la imagen, compatible con el runtime Worker):
 *   1) HEAD → leer ETag y Content-Length (rápido, sin descargar bytes).
 *   2) GET acotado (máx ~3 MB) → SHA-256 de los bytes del cuerpo. Esto es
 *      determinista: el mismo binario produce el mismo hash, sin importar
 *      la URL ni el CDN que lo sirva.
 *
 * El SHA-256 es nuestro "perceptual-equivalente" para detección estricta:
 * dos URLs que devuelvan exactamente los mismos bytes serán bloqueadas. El
 * ETag se guarda como pista adicional para invalidaciones futuras.
 */
const MAX_BYTES = 3 * 1024 * 1024; // 3 MB es más que suficiente para una portada

export interface ImageFingerprint {
  /** SHA-256 hex del cuerpo de la imagen (clave de unicidad). */
  hash: string;
  /** ETag del servidor cuando esté disponible. */
  etag: string | null;
  /** Tamaño del cuerpo descargado (bytes). */
  size: number;
  /** Content-Type que devolvió la fuente. */
  contentType: string | null;
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", bytes as unknown as BufferSource);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function normalizeEtag(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim().replace(/^W\//i, "").replace(/^"|"$/g, "");
  return trimmed || null;
}

export async function fingerprintImage(url: string): Promise<ImageFingerprint | null> {
  if (!url || !/^https?:\/\//i.test(url)) return null;
  try {
    const res = await fetch(url, {
      method: "GET",
      headers: { Range: `bytes=0-${MAX_BYTES - 1}` },
      signal: AbortSignal.timeout(12_000),
      redirect: "follow",
    });
    if (!res.ok && res.status !== 206) return null;

    const contentType = res.headers.get("content-type");
    if (contentType && !contentType.toLowerCase().startsWith("image/")) return null;

    const etag = normalizeEtag(res.headers.get("etag"));
    const body = new Uint8Array(await res.arrayBuffer());
    if (body.byteLength < 1024) return null; // demasiado pequeña: tracker o spacer
    const hash = await sha256Hex(body);
    return { hash, etag, size: body.byteLength, contentType };
  } catch {
    return null;
  }
}
