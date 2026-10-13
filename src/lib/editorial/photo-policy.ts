import type { LicensedPhoto } from "./types";

export function normalizedSubject(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
function hostUrl(value: string, host: string): URL | undefined {
  try {
    const url = new URL(value);
    return url.protocol === "https:" &&
      url.hostname === host &&
      !url.username &&
      !url.password &&
      !url.port
      ? url
      : undefined;
  } catch {
    return;
  }
}
export function commonsImageUrl(value: string): boolean {
  return (
    hostUrl(value, "upload.wikimedia.org")?.pathname.startsWith("/wikipedia/commons/") ?? false
  );
}
export function openPhotoLicense(name: string, value: string): boolean {
  const url = hostUrl(value, "creativecommons.org");
  if (!url || url.search || url.hash) return false;
  if (/^\/licenses\/by(?:-sa)?\/(?:2\.0|2\.5|3\.0|4\.0)\/?$/.test(url.pathname))
    return (
      /^CC BY(?:-SA)? (?:2\.0|2\.5|3\.0|4\.0)$/i.test(name) &&
      /by-sa/.test(url.pathname) === /BY-SA/i.test(name) &&
      url.pathname.includes(name.split(" ").at(-1)!)
    );
  return (
    (name === "CC0" && url.pathname === "/publicdomain/zero/1.0/") ||
    (name === "Public domain" && url.pathname === "/publicdomain/mark/1.0/")
  );
}
export function validPhotoEvidence(
  photo: LicensedPhoto | undefined,
  subject: string | undefined,
  cover: string,
): boolean {
  if (
    !photo ||
    !subject ||
    photo.provider !== "wikimedia-commons" ||
    photo.scope !== "subject-archive"
  )
    return false;
  return (
    normalizedSubject(photo.subject) === normalizedSubject(subject) &&
    /^Q\d+$/.test(photo.entityId) &&
    photo.fileTitle.startsWith("File:") &&
    Number.isFinite(Date.parse(photo.checkedAt)) &&
    !!photo.credit.trim() &&
    openPhotoLicense(photo.license, photo.licenseUrl) &&
    photo.url === cover &&
    commonsImageUrl(cover) &&
    !!hostUrl(photo.pageUrl, "commons.wikimedia.org")?.pathname.startsWith("/wiki/File:")
  );
}
