import type { LicensedPhoto } from "../src/lib/editorial/types";

/** Synthetic data only; no claim about a real artist/file/photographer. */
export function photoFixture(subject = "Concierto de prueba"): LicensedPhoto {
  const filename = `${subject}.jpg`;
  return {
    provider: "wikimedia-commons",
    subject,
    entityId: "Q123",
    fileTitle: `File:${filename}`,
    url: `https://upload.wikimedia.org/wikipedia/commons/a/ab/${encodeURIComponent(filename)}`,
    pageUrl: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(filename)}`,
    credit: "Fotógrafa de prueba",
    license: "CC BY 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    checkedAt: "2026-10-09T03:00:00Z",
    scope: "subject-archive",
  };
}
export function commonsPageFixture(subject = "Concierto de prueba") {
  const photo = photoFixture(subject);
  return {
    title: photo.fileTitle,
    imageinfo: [
      {
        url: photo.url,
        thumburl: photo.url,
        descriptionurl: photo.pageUrl,
        mime: "image/jpeg",
        mediatype: "BITMAP",
        width: 2000,
        height: 1400,
        extmetadata: {
          ImageDescription: { value: `Fotografía de ${subject} durante un concierto anterior.` },
          Artist: { value: photo.credit },
          LicenseShortName: { value: photo.license },
          LicenseUrl: { value: photo.licenseUrl },
          Categories: { value: "Concert photographs" },
        },
      },
    ],
  };
}
