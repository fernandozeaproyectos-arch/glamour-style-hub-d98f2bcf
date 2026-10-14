export const COVER_SITE = "https://glamouryestilo.com";
export const COVER_BUCKET = "managed-covers";
export const MAX_COVER_BYTES = 12 * 1024 * 1024;
export function managedCoverId(raw: string): string | null {
  try {
    const url = new URL(raw, COVER_SITE);
    if (url.origin !== COVER_SITE || url.search || url.hash) return null;
    return /^\/api\/public\/covers\/([a-f0-9]{64})$/.exec(url.pathname)?.[1] ?? null;
  } catch {
    return null;
  }
}
export function coverUrl(id: string) {
  return `${COVER_SITE}/api/public/covers/${id}`;
}
/** A closed hostname list, not an arbitrary URL proxy. Redirects are checked again. */
export function allowedCoverUrl(raw: string, projectUrl: string, extraHosts = ""): URL {
  const url = new URL(raw, COVER_SITE);
  const hosts = new Set([
    "glamouryestilo.com",
    "upload.wikimedia.org",
    "thumb.wikimedia.org",
    new URL(projectUrl).hostname,
    ...extraHosts
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean),
  ]);
  if (
    url.protocol !== "https:" ||
    url.port ||
    url.username ||
    url.password ||
    !hosts.has(url.hostname) ||
    /^\[|^\d+\.\d+\.\d+\.\d+$|^localhost$|\.(?:local|internal)$/i.test(url.hostname)
  )
    throw new Error("cover-host-not-approved");
  // Restrict the Supabase origin to actual storage objects.
  if (
    url.hostname === new URL(projectUrl).hostname &&
    !/^\/storage\/v1\/(?:object|render\/image)\/(?:public|sign)\//.test(url.pathname)
  )
    throw new Error("cover-storage-path-invalid");
  if (url.hostname === "upload.wikimedia.org" && !url.pathname.startsWith("/wikipedia/commons/"))
    throw new Error("cover-commons-path-invalid");
  if (url.hostname === "glamouryestilo.com" && !url.pathname.startsWith("/__l5e/"))
    throw new Error("cover-site-path-invalid");
  return url;
}
export function commonsFilename(raw: string): string | null {
  try {
    const url = new URL(raw);
    if (
      url.protocol !== "https:" ||
      !["upload.wikimedia.org", "thumb.wikimedia.org"].includes(url.hostname)
    )
      return null;
    // File identity comes from the original name, never the guessed hash or thumb suffix.
    const m = /^\/wikipedia\/commons\/(?:thumb\/)?[a-f0-9]\/[a-f0-9]{2}\/([^/]+)(?:\/[^/]+)?$/.exec(
      url.pathname,
    );
    return m ? decodeURIComponent(m[1]).replace(/_/g, " ") : null;
  } catch {
    return null;
  }
}
export function rasterType(bytes: Uint8Array): "image/jpeg" | "image/png" | "image/webp" | null {
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "image/jpeg";
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => bytes[i] === v)) return "image/png";
  const ascii = (start: number, end: number) => String.fromCharCode(...bytes.slice(start, end));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}
export function plainMetadata(raw: unknown): string {
  return typeof raw === "string"
    ? raw
        .replace(/<[^>]*>/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/\s+/g, " ")
        .trim()
    : "";
}
