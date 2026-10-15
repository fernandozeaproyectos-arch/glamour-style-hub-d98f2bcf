import {
  COVER_BUCKET,
  MAX_COVER_BYTES,
  allowedCoverUrl,
  commonsFilename,
  coverUrl,
  managedCoverId,
  plainMetadata,
  rasterType,
} from "./policy";
import type { CoverAsset, CoverDb } from "./db.server";
import { validateRaster } from "./raster.server";
import { openPhotoLicense } from "../editorial/photo-policy";
export type CoverEvidence = {
  alt: string;
  sourceUrl?: string;
  credit?: string;
  license?: string;
  licenseUrl?: string;
  permission?: string;
  /** Extra host allowed for this one download (official venue/promoter press image). */
  pressHost?: string;
};
const env = (name: string) => {
  const runtime = globalThis as typeof globalThis & {
    Deno?: { env?: { get?: (n: string) => string | undefined } };
    process?: { env?: Record<string, string | undefined> };
  };
  return runtime.Deno?.env?.get?.(name) ?? runtime.process?.env?.[name];
};
async function bounded(response: Response, max: number) {
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`cover-http-${response.status}`);
  }
  const reader = response.body?.getReader();
  if (!reader) throw new Error("cover-empty");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > max) throw new Error("cover-too-large");
      chunks.push(part.value);
    }
  } finally {
    await reader.cancel();
  }
  const bytes = new Uint8Array(size);
  let pos = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, pos);
    pos += chunk.length;
  }
  return bytes;
}
export async function downloadCover(
  raw: string,
  project: string,
  request: typeof fetch = fetch,
  extra = "",
) {
  let url = allowedCoverUrl(raw, project, extra);
  const signal = AbortSignal.timeout(12000);
  for (let i = 0; i < 4; i++) {
    const response = await request(url.href, {
      redirect: "manual",
      signal,
      headers: {
        Accept: "image/jpeg,image/png,image/webp",
        "User-Agent": "GlamourYEstiloCovers/1.0 (https://glamouryestilo.com)",
      },
    });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");
      await response.body?.cancel();
      if (!location) throw new Error("cover-redirect-invalid");
      url = allowedCoverUrl(new URL(location, url).href, project, extra);
      continue;
    }
    const bytes = await bounded(response, MAX_COVER_BYTES);
    const type = rasterType(bytes);
    if (
      !type ||
      bytes.length < 1024 ||
      (response.headers.get("content-type") ?? "").split(";")[0].toLowerCase() !== type
    )
      throw new Error("cover-not-a-raster-photo");
    await validateRaster(bytes);
    return { bytes, type, url: url.href };
  }
  throw new Error("cover-too-many-redirects");
}
/** Canonical Commons URL and rights from the API, never guessed directory hashes. */
export async function resolveCommons(
  raw: string,
  evidence: CoverEvidence,
  request: typeof fetch = fetch,
) {
  const filename = commonsFilename(raw);
  if (!filename) return { url: raw, evidence };
  const api = new URL("https://commons.wikimedia.org/w/api.php");
  api.search = new URLSearchParams({
    action: "query",
    format: "json",
    titles: `File:${filename}`,
    prop: "imageinfo",
    iiprop: "url|mime|mediatype|extmetadata",
    iiurlwidth: "1280",
    redirects: "1",
  }).toString();
  const data = JSON.parse(
    new TextDecoder().decode(
      await bounded(
        // Workers reject redirect:"error"; "manual" makes any redirect fail via bounded().
        await request(api.href, {
          redirect: "manual",
          signal: AbortSignal.timeout(8000),
          headers: { "User-Agent": "GlamourYEstiloCovers/1.0 (https://glamouryestilo.com)" },
        }),
        1_000_000,
      ),
    ),
  );
  const pages = Object.values(data.query?.pages ?? {}) as Array<{
    title?: string;
    imageinfo?: Array<{
      url: string;
      thumburl?: string;
      descriptionurl: string;
      mime: string;
      mediatype: string;
      extmetadata: Record<string, { value?: unknown }>;
    }>;
  }>;
  const info = pages[0]?.imageinfo?.[0];
  if (!info || info.mediatype !== "BITMAP" || !/^image\/(jpeg|png|webp)$/.test(info.mime))
    throw new Error("cover-commons-file-not-photo");
  const m = (key: string) => plainMetadata(info.extmetadata?.[key]?.value);
  const license = m("LicenseShortName").replace(/^CC0 1\.0$/, "CC0");
  const licenseUrl = m("LicenseUrl")
    .replace(/^http:/, "https:")
    .replace(/\/deed\.[a-z-]+$/, "/");
  const credit = m("Attribution") || m("Artist");
  if (!openPhotoLicense(license, licenseUrl) || !credit || m("Restrictions"))
    throw new Error("cover-commons-rights-unverified");
  if (
    /\b(logo|poster|drawing|illustration|painting|screenshot|ai[- ]generated|midjourney|stable diffusion)\b/i.test(
      `${pages[0]?.title} ${m("ImageDescription")} ${m("Categories")}`,
    )
  )
    throw new Error("cover-commons-not-photographic");
  if (
    !commonsFilename(info.url) ||
    new URL(info.descriptionurl).hostname !== "commons.wikimedia.org"
  )
    throw new Error("cover-commons-origin-invalid");
  return {
    url:
      info.thumburl &&
      ["upload.wikimedia.org", "thumb.wikimedia.org"].includes(new URL(info.thumburl).hostname) &&
      new URL(info.thumburl).protocol === "https:" &&
      new URL(info.thumburl).pathname.startsWith("/wikipedia/commons/thumb/")
        ? info.thumburl
        : info.url,
    evidence: {
      ...evidence,
      sourceUrl: info.descriptionurl,
      credit,
      license,
      licenseUrl,
      permission: `${license}; ${licenseUrl}; ${credit}`,
    },
  };
}
export async function prepareCover(
  db: CoverDb,
  raw: string,
  evidence: CoverEvidence,
  request: typeof fetch = fetch,
): Promise<{ url: string; asset: CoverAsset }> {
  const existing = managedCoverId(raw);
  if (existing) {
    const result = await db.from("cover_assets").select("*").eq("id", existing).single();
    if (result.error || !result.data) throw new Error("cover-managed-asset-missing");
    const blob = await db.storage.from(COVER_BUCKET).download(result.data.storage_path);
    if (blob.error || !blob.data) throw new Error("cover-managed-file-missing");
    return { url: coverUrl(existing), asset: result.data };
  }
  const resolved = await resolveCommons(raw, evidence, request);
  const proof = resolved.evidence;
  if (!proof.alt || !proof.sourceUrl || !proof.permission || !proof.credit || !proof.license)
    throw new Error("cover-rights-evidence-required");
  if (
    proof.alt.length > 200 ||
    proof.credit.length > 500 ||
    proof.license.length > 120 ||
    proof.permission.length > 2000
  )
    throw new Error("cover-evidence-too-long");
  if (proof.licenseUrl) {
    const licenseLink = new URL(proof.licenseUrl);
    if (
      licenseLink.protocol !== "https:" ||
      licenseLink.username ||
      licenseLink.password ||
      licenseLink.port
    )
      throw new Error("cover-license-url-invalid");
  }
  if (
    /^(CC BY|CC0|Public domain)/i.test(proof.license) &&
    !openPhotoLicense(proof.license, proof.licenseUrl ?? "")
  )
    throw new Error("cover-license-unverified");
  const source = new URL(proof.sourceUrl);
  if (source.protocol !== "https:" || source.username || source.password)
    throw new Error("cover-evidence-url-invalid");
  const project = env("SUPABASE_URL") ?? env("VITE_SUPABASE_URL");
  if (!project) throw new Error("cover-project-unconfigured");
  const file = await downloadCover(
    resolved.url,
    project,
    request,
    [env("COVER_IMAGE_ALLOWED_HOSTS") ?? "", evidence.pressHost ?? ""].join(","),
  );
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", file.bytes as BufferSource));
  const id = Array.from(digest, (b) => b.toString(16).padStart(2, "0")).join("");
  const ext = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[file.type];
  const storagePath = `${id}.${ext}`;
  // Immutable content-addressed files. Never replace a different photo at a stable URL.
  const uploaded = await db.storage.from(COVER_BUCKET).upload(storagePath, file.bytes, {
    contentType: file.type,
    upsert: false,
    cacheControl: "31536000",
  });
  if (
    uploaded.error &&
    !["409", "Duplicate"].includes(String(uploaded.error.statusCode)) &&
    !/already exists|duplicate/i.test(uploaded.error.message)
  )
    throw new Error("cover-storage-upload-failed");
  const sharePath = `${id}-share-v1.jpg`;
  const preview = await (await import("./share.server")).shareJpeg(file.bytes, file.type);
  const shareUploaded = await db.storage.from(COVER_BUCKET).upload(sharePath, preview, {
    contentType: "image/jpeg",
    upsert: false,
    cacheControl: "31536000",
  });
  if (
    shareUploaded.error &&
    !["409", "Duplicate"].includes(String(shareUploaded.error.statusCode)) &&
    !/already exists|duplicate/i.test(shareUploaded.error.message)
  )
    throw new Error("cover-share-upload-failed");
  const asset: CoverAsset = {
    id,
    storage_path: storagePath,
    share_path: sharePath,
    content_type: file.type,
    bytes: file.bytes.length,
    original_url: resolved.url,
    source_url: proof.sourceUrl,
    credit: proof.credit,
    license: proof.license,
    license_url: proof.licenseUrl ?? "",
    permission: proof.permission,
    alt: proof.alt,
    checked_at: new Date().toISOString(),
  };
  const saved = await db
    .from("cover_assets")
    .upsert(asset, { onConflict: "id", ignoreDuplicates: true });
  if (saved.error) throw new Error("cover-metadata-save-failed");
  return { url: coverUrl(id), asset };
}
export function coverCredit(asset: CoverAsset): string {
  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const license = asset.license_url
    ? `<a href="${esc(asset.license_url)}" rel="license noopener">${esc(asset.license)}</a>`
    : esc(asset.license);
  return `<p><small>${esc(asset.alt)} Foto: ${esc(asset.credit)}. ${license}. <a href="${esc(asset.source_url)}" rel="noopener">Procedencia de la fotografía</a>.</small></p>`;
}
