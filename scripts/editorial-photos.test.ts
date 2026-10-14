import { describe, expect, test } from "bun:test";
import {
  attachCommonsPhoto,
  findCommonsPhoto,
  musicalIdentity,
  photoFromCommons,
} from "../src/lib/editorial/sources/commons-photo.server";
import {
  commonsImageUrl,
  openPhotoLicense,
  validPhotoEvidence,
} from "../src/lib/editorial/photo-policy";
import { corroborateEvents } from "../src/lib/editorial/corroboration";
import { diverseSourceOrder, selectCycleDrafts } from "../src/lib/editorial/selection";
import { publicationReviewReason } from "../src/lib/editorial/policy";
import { eventDraftsFromHtml } from "../src/lib/editorial/sources/events";
import { commonsPageFixture, photoFixture } from "./editorial-photo-fixture";

const subject = "Grupo de prueba";
const entity = (id = "Q123", name = subject) => ({
  id,
  labels: { es: { value: name } },
  claims: {
    P31: [{ mainsnak: { datavalue: { value: { id: "Q215380" } } } }],
    P18: [{ mainsnak: { datavalue: { value: `${name}.jpg` } } }],
  },
});
const draft = () =>
  eventDraftsFromHtml(
    `<script type="application/ld+json">${JSON.stringify({
      "@type": "MusicEvent",
      name: subject,
      startDate: "2026-11-20",
      location: {
        name: "Recinto",
        address: { addressLocality: "Ciudad de México", addressCountry: "MX" },
      },
    })}</script>`,
    "https://events.example.com/event",
    {
      name: "Recinto oficial",
      type: "official",
      category: "celebridades",
      rss: "https://events.example.com/",
    },
    new Date("2026-10-09"),
  )[0];

describe("Fotografías relacionadas con licencia comprobable", () => {
  test("Solo admite licencias abiertas que coinciden con su URL, sin credenciales", () => {
    expect(openPhotoLicense("CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/")).toBe(
      true,
    );
    expect(
      openPhotoLicense("CC BY-SA 3.0", "https://creativecommons.org/licenses/by-sa/3.0/"),
    ).toBe(true);
    expect(openPhotoLicense("CC0", "https://creativecommons.org/publicdomain/zero/1.0/")).toBe(
      true,
    );
    for (const [name, url] of [
      ["CC BY-NC 4.0", "https://creativecommons.org/licenses/by-nc/4.0/"],
      ["CC BY-ND 4.0", "https://creativecommons.org/licenses/by-nd/4.0/"],
      ["CC BY 4.0", "https://creativecommons.org/licenses/by-sa/4.0/"],
      ["CC BY 4.0", "https://other.example.com/licenses/by/4.0/"],
      ["CC BY 4.0", "https://key@creativecommons.org/licenses/by/4.0/"],
    ])
      expect(openPhotoLicense(name, url)).toBe(false);
  });
  test("No usa un homónimo ajeno a la música ni coincidencias parciales", () => {
    expect(musicalIdentity(entity(), subject)).toBe(true);
    expect(musicalIdentity(entity(), "Grupo")).toBe(false);
    expect(
      musicalIdentity(
        { ...entity(), claims: { P31: [{ mainsnak: { datavalue: { value: { id: "Q5" } } } }] } },
        subject,
      ),
    ).toBe(false);
    expect(
      musicalIdentity(
        {
          ...entity(),
          claims: {
            P31: [{ mainsnak: { datavalue: { value: { id: "Q5" } } } }],
            P106: [{ mainsnak: { datavalue: { value: { id: "Q177220" } } } }],
          },
        },
        subject,
      ),
    ).toBe(true);
  });
  test("Verifica archivo, descripción, tamaño, tipo fotográfico, autor y licencia", () => {
    const page = commonsPageFixture(subject);
    const photo = photoFromCommons(page, subject, "Q123", `${subject}.jpg`)!;
    expect(photo.credit).toBe("Fotógrafa de prueba");
    expect(photo.scope).toBe("subject-archive");
    expect(validPhotoEvidence(photo, subject, photo.url)).toBe(true);
    expect(photoFromCommons(page, "Otro artista", "Q123", `${subject}.jpg`)).toBeUndefined();
    for (const changes of [
      { mime: "image/svg+xml", mediatype: "DRAWING" },
      { width: 120, height: 100 },
      { url: "https://other.example.com/photo.jpg" },
      { extmetadata: { ...page.imageinfo[0].extmetadata, Artist: { value: "" } } },
      {
        extmetadata: {
          ...page.imageinfo[0].extmetadata,
          ImageDescription: { value: `AI-generated illustration of ${subject}` },
        },
      },
      {
        extmetadata: {
          ...page.imageinfo[0].extmetadata,
          LicenseShortName: { value: "All rights reserved" },
        },
      },
    ])
      expect(
        photoFromCommons(
          { ...page, imageinfo: [{ ...page.imageinfo[0], ...changes }] },
          subject,
          "Q123",
          `${subject}.jpg`,
        ),
      ).toBeUndefined();
    expect(
      commonsImageUrl("https://upload.wikimedia.org.evil.example.com/wikipedia/commons/photo.jpg"),
    ).toBe(false);
  });
  test("Reconoce procedencia de cámara sin aceptar gráficos ni perder identidad", () => {
    const page = commonsPageFixture(subject);
    page.imageinfo[0].extmetadata.LicenseShortName = { value: "CC BY-SA 2.0" };
    page.imageinfo[0].extmetadata.LicenseUrl = {
      value: "https://creativecommons.org/licenses/by-sa/2.0",
    };
    page.imageinfo[0].extmetadata.ImageDescription = { value: `${subject} en el estudio cantando` };
    page.imageinfo[0].extmetadata.Categories = {
      value: "Taken with Canon EOS 550D|Streaming|Flickr images reviewed by FlickreviewR",
    };
    expect(photoFromCommons(page, subject, "Q123", `${subject}.jpg`)).toBeDefined();
    page.imageinfo[0].extmetadata.ImageDescription = { value: `Drawing of ${subject}` };
    expect(photoFromCommons(page, subject, "Q123", `${subject}.jpg`)).toBeUndefined();
    page.imageinfo[0].extmetadata.ImageDescription = { value: "Otro grupo en el estudio cantando" };
    expect(photoFromCommons(page, subject, "Q123", `${subject}.jpg`)).toBeUndefined();
  });
  test("Resuelve el nuevo host de miniaturas en el origen aprobado del archivo", () => {
    const page = commonsPageFixture(subject);
    page.imageinfo[0].thumburl =
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Grupo.jpg/1920px-Grupo.jpg";
    const photo = photoFromCommons(page, subject, "Q123", `${subject}.jpg`)!;
    expect(photo.url).toBe(
      `https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/${encodeURIComponent(subject)}.jpg/1280px-${encodeURIComponent(subject)}.jpg`,
    );
    expect(validPhotoEvidence(photo, subject, photo.url)).toBe(true);
    page.imageinfo[0].width = 900;
    expect(photoFromCommons(page, subject, "Q123", `${subject}.jpg`)!.url).toContain("/900px-");
  });
  test("No acepta miniaturas de un origen desconocido", () => {
    const page = commonsPageFixture(subject);
    page.imageinfo[0].thumburl = "https://other.example.com/photo.jpg";
    expect(photoFromCommons(page, subject, "Q123", `${subject}.jpg`)).toBeUndefined();
  });
  test("Crédito y licencia quedan en el artículo y la imagen se identifica como archivo", () => {
    const original = draft();
    const photo = photoFixture(subject);
    const enriched = attachCommonsPhoto(original, photo);
    expect(publicationReviewReason(original)).toBe("fotografía-real-del-protagonista-pendiente");
    expect(publicationReviewReason(enriched)).toBeUndefined();
    expect(enriched.contentHtml).toContain(photo.credit);
    expect(enriched.contentHtml).toContain(photo.licenseUrl);
    expect(enriched.contentHtml).toContain("no corresponde a la presentación anunciada");
    expect(enriched.coverImageAlt).toContain("archivo");
    expect(() => attachCommonsPhoto(original, photoFixture("Otro artista"))).toThrow(
      "photo-subject-mismatch",
    );
    expect(
      publicationReviewReason({ ...enriched, photo: { ...photo, subject: "Otro artista" } }),
    ).toBe("fotografía-real-del-protagonista-pendiente");
  });
  test("Consulta la identidad exacta y el archivo indicado por P18, sin búsqueda aleatoria de fotos", async () => {
    const calls: URL[] = [];
    const request = (async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      calls.push(url);
      if (url.searchParams.get("action") === "wbsearchentities")
        return Response.json({ search: [{ id: "Q123", label: subject }] });
      if (url.searchParams.get("action") === "wbgetentities")
        return Response.json({ entities: { Q123: entity() } });
      return Response.json({ query: { pages: { "1": commonsPageFixture(subject) } } });
    }) as typeof fetch;
    const issues: string[] = [];
    const photo = await findCommonsPhoto(subject, (issue) => issues.push(issue), request);
    expect(photo?.fileTitle).toBe(`File:${subject}.jpg`);
    expect(issues).toEqual([]);
    expect(calls).toHaveLength(3);
    expect(calls[2].searchParams.get("titles")).toBe(`File:${subject}.jpg`);
    expect(
      calls.every((url) => ["www.wikidata.org", "commons.wikimedia.org"].includes(url.hostname)),
    ).toBe(true);
  });
  test("Identidad ambigua y fallos de red no producen una fotografía de sustitución", async () => {
    const request = (async (input: RequestInfo | URL) =>
      new URL(String(input)).searchParams.get("action") === "wbsearchentities"
        ? Response.json({
            search: [
              { id: "Q123", label: subject },
              { id: "Q456", label: subject },
            ],
          })
        : Response.json({ entities: { Q123: entity(), Q456: entity("Q456") } })) as typeof fetch;
    const issues: string[] = [];
    expect(await findCommonsPhoto(subject, (issue) => issues.push(issue), request)).toBeUndefined();
    expect(issues.join(" ")).toContain("ambiguous");
    expect(
      await findCommonsPhoto(
        subject,
        (issue) => issues.push(issue),
        (async () => new Response("denied", { status: 403 })) as typeof fetch,
      ),
    ).toBeUndefined();
    expect(issues.join(" ")).toContain("photo-http-403");
  });
});

describe("Fuentes y diversidad", () => {
  test("Dos fuentes primarias que coinciden conservan ambas referencias y una identidad", () => {
    const a = draft();
    const b = {
      ...a,
      sourceName: "Promotora",
      sourceUrl: "https://promoter.example.com/event",
      fingerprintInput: "second-source",
    };
    const result = corroborateEvents([a, b]);
    expect(result).toHaveLength(1);
    expect(result[0].supportingSources).toHaveLength(2);
    expect(result[0].fingerprintAliases).toContain("second-source");
    expect(result[0].contentHtml).toContain(b.sourceUrl);
  });
  test("Una fecha, ciudad o sede distinta no se presenta como corroboración", () => {
    const a = draft();
    for (const change of [
      { date: "2026-11-21" },
      { city: "Monterrey" },
      { venue: "Otro recinto" },
    ]) {
      const b = {
        ...a,
        fingerprintInput: "different",
        eventFacts: { ...a.eventFacts!, ...change },
      };
      expect(corroborateEvents([a, b])).toHaveLength(2);
    }
  });
  test("Una fuente con muchos registros no desplaza al resto", () => {
    const a = attachCommonsPhoto(draft(), photoFixture(subject));
    const many = Array.from({ length: 20 }, (_, i) => ({ ...a, fingerprintInput: `a:${i}` }));
    const other = { ...a, sourceName: "Otra fuente", fingerprintInput: "b:1" };
    expect(diverseSourceOrder([...many, other])[1].sourceName).toBe("Otra fuente");
    expect(selectCycleDrafts([...many, other]).some((d) => d.sourceName === "Otra fuente")).toBe(
      true,
    );
  });
  test("La nota de prueba eliminada no se recrea desde el anuncio oficial", () => {
    const events = ["2026-10-13", "2026-10-14"].map((startDate) => ({
      "@type": "MusicEvent",
      name: "Hombres G",
      startDate,
      location: {
        name: "Auditorio Nacional",
        address: { addressLocality: "Ciudad de México", addressCountry: "MX" },
      },
    }));
    const result = eventDraftsFromHtml(
      `<script type="application/ld+json">${JSON.stringify(events)}</script>`,
      "https://www.auditorio.com.mx/cartelera/2026/octubre/hombres-g.html",
      {
        name: "Auditorio Nacional",
        type: "official",
        category: "celebridades",
        rss: "https://www.auditorio.com.mx/",
      },
      new Date("2026-10-09"),
    );
    expect(result).toHaveLength(1);
    expect(result[0].eventFacts?.date).toBe("2026-10-13");
  });
});

describe("Alternativas fotográficas del mismo artista", () => {
  test("si P18 no tiene permiso busca otros archivos ligados a la identidad verificada", async () => {
    const calls: URL[] = [];
    const request = (async (raw: unknown) => {
      const url = new URL(String(raw));
      calls.push(url);
      if (url.searchParams.get("action") === "wbsearchentities")
        return Response.json({ search: [{ id: "Q123", label: subject }] });
      if (url.searchParams.get("action") === "wbgetentities")
        return Response.json({ entities: { Q123: entity() } });
      const page = commonsPageFixture(subject);
      if (!url.searchParams.has("generator"))
        page.imageinfo[0].extmetadata.LicenseShortName.value = "All rights reserved";
      else page.title = `File:${subject} live.jpg`;
      return Response.json({ query: { pages: { 1: page } } });
    }) as typeof fetch;
    const photo = await findCommonsPhoto(subject, () => {}, request);
    expect(photo?.fileTitle).toBe(`File:${subject} live.jpg`);
    expect(calls.some((url) => url.searchParams.get("gsrsearch")?.includes("P180=Q123"))).toBe(
      true,
    );
  });
  test("si una candidata no se puede descargar prueba la siguiente foto autorizada", async () => {
    const accepted: string[] = [];
    const request = (async (raw: unknown) => {
      const url = new URL(String(raw));
      if (url.searchParams.get("action") === "wbsearchentities")
        return Response.json({ search: [{ id: "Q123", label: subject }] });
      if (url.searchParams.get("action") === "wbgetentities")
        return Response.json({ entities: { Q123: entity() } });
      const page = commonsPageFixture(subject);
      if (url.searchParams.has("generator")) page.title = `File:${subject} alternate.jpg`;
      return Response.json({ query: { pages: { 1: page } } });
    }) as typeof fetch;
    const photo = await findCommonsPhoto(
      subject,
      () => {},
      request,
      "music",
      async (candidate) => {
        accepted.push(candidate.fileTitle);
        return candidate.fileTitle.includes("alternate");
      },
    );
    expect(photo?.fileTitle).toContain("alternate");
    expect(accepted).toHaveLength(2);
  });
  test("EXIF de cámara acredita una foto sin categoría Taken with, pero no acepta dibujos", () => {
    const page = commonsPageFixture(subject);
    page.imageinfo[0].extmetadata.ImageDescription.value = subject;
    page.imageinfo[0].extmetadata.Categories.value = subject;
    Object.assign(page.imageinfo[0], {
      metadata: [
        { name: "Model", value: "Camera model" },
        { name: "Make", value: "Camera maker" },
      ],
    });
    expect(photoFromCommons(page, subject, "Q123", `${subject}.jpg`)).toBeDefined();
    page.imageinfo[0].extmetadata.ImageDescription.value = `AI-generated illustration of ${subject}`;
    expect(photoFromCommons(page, subject, "Q123", `${subject}.jpg`)).toBeUndefined();
  });
});
