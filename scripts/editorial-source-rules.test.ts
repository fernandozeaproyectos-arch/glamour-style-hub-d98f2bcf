import { officialPageDrafts } from "../src/lib/editorial/sources/official-page-adapters";
import { fetchSource, sourceFailure } from "../src/lib/editorial/sources/transport.server";
import { eventDetailLinks } from "../src/lib/editorial/sources/event-discovery";
import { isEditorialCover, editorialCoverUrl } from "../src/lib/editorial/cover-data";
import { renderEditorialCover, editorialCoverResponse } from "../src/lib/editorial/cover.server";
import jpeg from "jpeg-js";
import {
  ticketmasterDrafts,
  collectTicketmasterDrafts,
} from "../src/lib/editorial/sources/ticketmaster.server";
import { describe, expect, test } from "bun:test";
import {
  buildByMode,
  configuredSourceType,
  resolveOfficialTitle,
} from "../src/lib/editorial/sources/external.server";
import { parseRss, descriptionToParagraphs } from "../src/lib/editorial/sources/rss.server";
import { eventDraftsFromHtml } from "../src/lib/editorial/sources/events";
import { registeredSources } from "../src/lib/editorial/sources/registry.server";
import { publicationReviewReason, publicHttpsUrl } from "../src/lib/editorial/policy";
import { editorialPriority, enforceFocusQuota } from "../src/lib/editorial/focus";
import { selectCycleDrafts } from "../src/lib/editorial/selection";
import { validateEditorialApproval } from "../src/lib/news-utils";
import { serializeStructuredData } from "../src/lib/structured-data";
import type { RegisteredSource } from "../src/lib/editorial/sources/official-sources";
import { attachCommonsPhoto } from "../src/lib/editorial/sources/commons-photo.server";
import { photoFixture } from "./editorial-photo-fixture";

const paragraphs = Array.from(
  { length: 12 },
  (_, i) =>
    `Párrafo ${i + 1}: la organización confirmó detalles verificables del encuentro y publicó la información necesaria para el público mexicano en sus canales oficiales, sin indicar disponibilidad de entradas.`,
);
const source: RegisteredSource = {
  name: "Organizador de prueba",
  rss: "https://events.example.com/feed/",
  category: "celebridades",
  type: "official",
  imagePermission: "Permiso de prensa de prueba",
};
const now = new Date("2026-10-08T12:00:00Z");
const event = {
  "@type": "MusicEvent",
  name: "Concierto de prueba",
  startDate: "2026-11-20T20:00:00-06:00",
  eventStatus: "https://schema.org/EventScheduled",
  location: {
    name: "Recinto de prueba",
    address: { addressLocality: "Monterrey", addressCountry: "México" },
  },
  image: "https://events.example.com/artist.jpg",
  description: "Texto de un tercero que no debe copiarse",
};
const page = (value: unknown) =>
  `<script type="application/ld+json">${JSON.stringify(value)}</script>`;
const draft = () => attachCommonsPhoto(
  eventDraftsFromHtml(page(event), "https://events.example.com/event", source, now)[0], photoFixture(event.name),
);

describe("Contenido y atribución", () => {
  test("Quién y otros medios solo detectan temas, sin copiar su cuerpo", () => {
    expect(configuredSourceType("Quién")).toBe("external");
    for (const type of ["external", "recognized", "doubtful"] as const) {
      const result = buildByMode(
        { name: "Medio", type },
        "Tema",
        "https://media.example.com/news",
        paragraphs,
        paragraphs.join(" "),
      );
      expect(result.mode).toBe("review");
      expect(result.html).not.toContain(paragraphs[0]);
    }
  });
  test("Una fuente oficial no implica permiso de reproducción", () => {
    expect(
      buildByMode(
        source,
        "Anuncio",
        "https://events.example.com/news",
        paragraphs,
        paragraphs.join(" "),
        { complete: true },
      ).reviewReason,
    ).toBe("permiso-de-texto-ausente");
  });
  test("Un RSS resumido no se publica aunque haya permiso", () => {
    expect(
      buildByMode(
        { ...source, fullTextPermission: "Permiso de prueba" },
        "Anuncio",
        "https://events.example.com/news",
        paragraphs,
        paragraphs.join(" "),
      ).reviewReason,
    ).toBe("rss-resumen-no-es-artículo-completo");
  });
  test("Un comunicado completo autorizado conserva todos sus párrafos y atribución", () => {
    const result = buildByMode(
      { ...source, fullTextPermission: "Permiso de prueba" },
      "Anuncio",
      "https://events.example.com/news",
      paragraphs,
      paragraphs.join(" "),
      { complete: true },
    );
    expect(result.mode).toBe("distributed");
    for (const paragraph of paragraphs) expect(result.html).toContain(paragraph);
    expect(result.html).toContain("no reclama la autoría");
    expect(result.excerpt.length).toBeLessThan(300);
  });
  test("El material incompleto y las acusaciones permanecen en revisión", () => {
    const licensed = { ...source, fullTextPermission: "Permiso de prueba" };
    expect(
      buildByMode(
        licensed,
        "Acusación de abuso",
        "https://events.example.com/news",
        paragraphs,
        paragraphs.join(" "),
        { complete: true },
      ).mode,
    ).toBe("review");
    expect(
      buildByMode(
        licensed,
        "Anuncio",
        "https://events.example.com/news",
        paragraphs,
        `${paragraphs.join(" ")}…`,
        { complete: true },
      ).mode,
    ).toBe("review");
  });
  test("Escapa HTML de comunicados y nunca conserva scripts", () => {
    const result = buildByMode(
      { ...source, fullTextPermission: "Permiso de prueba" },
      "Anuncio",
      "https://events.example.com/news",
      ["<script>alert(1)</script>", ...paragraphs],
      paragraphs.join(" "),
      { complete: true },
    );
    expect(result.html).not.toContain("<script>");
  });
  test("El titular genérico usa datos del comunicado", () => {
    expect(
      resolveOfficialTitle("Public Statement", [
        "La organización confirmó la fecha. Más detalles.",
      ]),
    ).toBe("La organización confirmó la fecha");
  });
  test("RSS completo conserva más de 8000 caracteres y el último párrafo", () => {
    const full = [
      ...paragraphs,
      ...paragraphs,
      ...paragraphs,
      ...paragraphs,
      "Último párrafo íntegro que debe conservarse en el cuerpo del comunicado.",
    ]
      .map((p) => `<p>${p}</p>`)
      .join("");
    const [item] = parseRss(
      `<rss><channel><item><title>Anuncio</title><link>https://events.example.com/news</link><description>Resumen corto</description><content:encoded><![CDATA[${full}]]></content:encoded></item></channel></rss>`,
    );
    expect(item.hasFullContent).toBe(true);
    expect(item.description.length).toBeGreaterThan(8000);
    expect(descriptionToParagraphs(item.description).at(-1)).toContain("Último párrafo íntegro");
  });
  test("Un feed con description únicamente se identifica como resumen", () => {
    const [item] = parseRss(
      "<rss><channel><item><title>Anuncio</title><link>https://events.example.com/news</link><description>Solo resumen</description></item></channel></rss>",
    );
    expect(item.hasFullContent).toBe(false);
  });
  test("Atom conserva su contenido y el enlace alternativo", () => {
    const [item] = parseRss(
      '<feed><entry><title>Anuncio</title><link href="https://events.example.com/news"/><content type="html">&lt;p&gt;Primer párrafo completo del evento confirmado.&lt;/p&gt;</content></entry></feed>',
    );
    expect(item.hasFullContent).toBe(true);
    expect(item.link).toBe("https://events.example.com/news");
  });
  test("No pierde el último bloque aunque sea corto", () => {
    const text = `${paragraphs.join(" ")} Fin.`;
    expect(descriptionToParagraphs(text).join(" ")).toBe(text);
  });
  test("Atom con atributos conserva el título y no usa el enlace self", () => {
    const [item] = parseRss(
      '<feed><entry><title type="text">Concierto anunciado</title><link rel="self" href="https://events.example.com/api"/><link rel="alternate" href="https://events.example.com/news"/><summary type="html">Resumen verificable</summary></entry></feed>',
    );
    expect(item.title).toBe("Concierto anunciado");
    expect(item.link).toBe("https://events.example.com/news");
    expect(item.description).toBe("Resumen verificable");
  });
  test("JSON-LD conserva el texto sin permitir cerrar el script", () => {
    const metadata = {
      headline: "</script><script>alert(1)</script> & anuncio",
      articleBody: paragraphs.join(" "),
    };
    const json = serializeStructuredData(metadata);
    expect(json).not.toContain("</script>");
    expect(JSON.parse(json)).toEqual(metadata);
  });
});

describe("Notas automáticas basadas en hechos de eventos", () => {
  test("Redacta desde datos y no copia description ni inventa precios o asistencia", () => {
    const article = draft();
    expect(article.contentHtml).not.toContain(event.description);
    expect(article.contentHtml).toContain(event.startDate);
    expect(article.contentHtml).toContain("Monterrey");
    expect(article.contentHtml).toContain("No es una reseña");
    expect(article.author).toBe("Glamour & Estilo");
    expect(publicationReviewReason(article)).toBeUndefined();
  });
  test("Identidad estable evita duplicados dentro de JSON-LD", () => {
    expect(
      eventDraftsFromHtml(
        page({ "@graph": [event, event] }),
        "https://events.example.com/event",
        source,
        now,
      ),
    ).toHaveLength(1);
    expect(draft().fingerprintInput).toBe(draft().fingerprintInput);
  });
  test("No acepta otra procedencia, fuente secundaria ni fecha sin huso horario", () => {
    expect(
      eventDraftsFromHtml(page(event), "https://untrusted.example.com/event", source, now),
    ).toEqual([]);
    expect(
      eventDraftsFromHtml(
        page(event),
        "https://events.example.com/event",
        { ...source, type: "recognized" },
        now,
      ),
    ).toEqual([]);
    expect(
      eventDraftsFromHtml(
        page({ ...event, startDate: "2026-11-20T20:00:00" }),
        "https://events.example.com/event",
        source,
        now,
      ),
    ).toEqual([]);
  });
  test("No publica eventos pasados, cancelados ni fechas inválidas", () => {
    for (const changes of [
      { startDate: "2026-01-01T20:00:00Z" },
      { startDate: "2027-02-30T20:00:00Z" },
    ]) {
      expect(
        eventDraftsFromHtml(
          page({ ...event, ...changes }),
          "https://events.example.com/event",
          source,
          now,
        ),
      ).toEqual([]);
    }
  });
  test("Cancelaciones y aplazamientos generan una alerta privada, sin republicar el anuncio", () => {
    for (const status of ["EventCancelled", "EventPostponed", "EventRescheduled"]) {
      const drafts = eventDraftsFromHtml(
        page({ ...event, eventStatus: `https://schema.org/${status}` }),
        "https://events.example.com/event",
        source,
        now,
      );
      expect(drafts).toHaveLength(1);
      expect(drafts[0].publicationMode).toBe("review");
      expect(publicationReviewReason(drafts[0])).toContain("Cambio de estado");
    }
  });
  test("Una tarjeta tipográfica no sustituye una fotografía real para publicar", () => {
    const article = eventDraftsFromHtml(
      page(event),
      "https://events.example.com/event",
      { ...source, imagePermission: undefined },
      now,
    )[0];
    expect(publicationReviewReason(article)).toBe("fotografía-real-del-protagonista-pendiente");
    expect(isEditorialCover(article.coverImageUrl)).toBe(true);
    expect(article.coverImageUrl).not.toBe(event.image);
    expect(article.coverImageAlt).toContain("Ilustración editorial");
    expect(article.imagePermission).toContain("propia");
  });
  test("Sin ciudad o recinto no rellena datos", () => {
    expect(
      eventDraftsFromHtml(
        page({ ...event, location: {} }),
        "https://events.example.com/event",
        source,
        now,
      ),
    ).toEqual([]);
  });
  test("No inserta ofertas de dominios no revisados", () => {
    const article = eventDraftsFromHtml(
      page({ ...event, offers: { url: "https://tickets.example.com/buy" } }),
      "https://events.example.com/event",
      source,
      now,
    )[0];
    expect(article.contentHtml).not.toContain("https://tickets.example.com");
  });
});

describe("Política, selección y revisión", () => {
  test("Bloquea contenido propio sin evidencia y permisos", () => {
    expect(publicationReviewReason({ ...draft(), sourceType: "own" })).toBe(
      "pendiente-verificación-editorial",
    );
    expect(publicationReviewReason({ ...draft(), evidence: undefined })).toBe("evidencia-ausente");
    expect(publicationReviewReason({ ...draft(), imagePermission: undefined })).toBe(
      "permiso-de-imagen-ausente",
    );
  });
  test("No clasifica todo concierto como México", () => {
    const mexico = draft();
    const usa = {
      ...mexico,
      title: "Concierto en Miami",
      excerpt: "Miami, Estados Unidos",
      tags: ["Conciertos", "Estados Unidos"],
    };
    expect(editorialPriority(mexico)).toBeLessThan(editorialPriority(usa));
  });
  test("La cuota completa espacios disponibles en ambos grupos", () => {
    const general = Array.from({ length: 5 }, (_, i) => ({
      ...draft(),
      title: `Belleza ${i}`,
      excerpt: "Rutinas",
      tags: ["Belleza"],
      categorySlug: "belleza",
    }));
    expect(enforceFocusQuota(general, 5)).toHaveLength(5);
  });
  test("Pendientes y duplicados no desplazan a noticias verificadas", () => {
    const ready = draft();
    const pending = Array.from({ length: 20 }, (_, i) => ({
      ...ready,
      fingerprintInput: `pending:${i}`,
      reviewReason: "pendiente",
    }));
    const selected = selectCycleDrafts([...pending, ready, ready]);
    expect(selected.filter((d) => !publicationReviewReason(d))).toHaveLength(1);
    expect(selected).toHaveLength(11);
  });
  test("No permite publicar un detector con un clic ni aprobarlo vacío", () => {
    const article = {
      title: "Tema",
      content: "Tema detectado en medio",
      author: "Glamour & Estilo",
      cover_image_url: "https://events.example.com/image.jpg",
    };
    expect(() => validateEditorialApproval(article, false)).toThrow();
    expect(() => validateEditorialApproval(article, true)).toThrow();
    expect(() =>
      validateEditorialApproval(
        { ...article, content: paragraphs.map((p) => `<p>${p}</p>`).join("") },
        true,
      ),
    ).not.toThrow();
  });
  test("Registro rechaza convenio ausente, páginas ajenas y hosts locales", () => {
    expect(() => registeredSources(JSON.stringify([{ ...source, type: "authorized" }]))).toThrow();
    expect(() =>
      registeredSources(
        JSON.stringify([{ ...source, eventPages: ["https://other.example.com/event"] }]),
      ),
    ).toThrow();
    for (const url of [
      "http://events.example.com",
      "https://127.0.0.1",
      "https://localhost",
      "https://foo.internal",
      "https://user:pass@events.example.com",
    ])
      expect(publicHttpsUrl(url)).toBe(false);
  });
});

test("source transport follows same-origin redirects without forwarding elsewhere", async () => {
  const visited: string[] = [];
  const request = (async (url: string, init: RequestInit) => {
    visited.push(url);
    expect(init.redirect).toBe("manual");
    return visited.length === 1
      ? new Response(null, { status: 301, headers: { location: "/feed.xml" } })
      : new Response("<rss/>");
  }) as typeof fetch;
  expect(await (await fetchSource("https://source.example.com/feed", {}, request)).text()).toBe(
    "<rss/>",
  );
  expect(visited).toEqual([
    "https://source.example.com/feed",
    "https://source.example.com/feed.xml",
  ]);
});

test("source transport rejects outside-origin redirects and redirect loops", async () => {
  let calls = 0;
  const outside = (async () => {
    calls++;
    return new Response(null, {
      status: 302,
      headers: { location: "https://other.example.com/feed" },
    });
  }) as typeof fetch;
  await expect(fetchSource("https://source.example.com/feed", {}, outside)).rejects.toThrow(
    "redirect-outside-source",
  );
  expect(calls).toBe(1);
  const loop = (async () =>
    new Response(null, { status: 301, headers: { location: "/feed" } })) as typeof fetch;
  await expect(fetchSource("https://source.example.com/feed", {}, loop)).rejects.toThrow(
    "too-many-redirects",
  );
});

test("source diagnostics expose safe categories, never raw exception messages", () => {
  expect(sourceFailure(new DOMException("private details", "TimeoutError"))).toBe("timeout");
  expect(sourceFailure(new Error("request contained a secret"))).toBe("network-or-runtime-error");
  expect(sourceFailure({ cause: { code: "ENOTFOUND" } })).toBe("ENOTFOUND");
  expect(sourceFailure(new Error("invalid-xml"))).toBe("invalid-xml");
});

test("event discovery bounds requests and excludes external and unsafe links", () => {
  const html = `<a href="/eventos/concierto">Evento</a>
    <a href="/eventos/concierto#info">Duplicate</a>
    <a href="https://other.example.com/eventos/otro">Outside</a>
    <a href="http://source.example.com/eventos/otro">HTTP</a>
    <a href="/contacto">Other</a><a href="/eventos/cartel.pdf">PDF</a>`;
  expect(eventDetailLinks(html, "https://source.example.com/")).toEqual([
    "https://source.example.com/eventos/concierto",
  ]);
  expect(
    eventDetailLinks(
      Array.from({ length: 20 }, (_, i) => `<a href="/evento/${i}">Link</a>`).join(""),
      "https://source.example.com/",
    ),
  ).toHaveLength(6);
});

test("official event-only configuration requires pages on its own origin", () => {
  expect(() =>
    registeredSources(
      JSON.stringify([
        {
          name: "Official",
          type: "official",
          category: "celebridades",
          rss: "https://source.example.com/",
          eventOnly: true,
        },
      ]),
    ),
  ).toThrow();
  expect(() =>
    registeredSources(
      JSON.stringify([
        {
          name: "Official",
          type: "official",
          category: "celebridades",
          rss: "https://source.example.com/",
          eventOnly: true,
          eventPages: ["https://outside.example.com/evento"],
        },
      ]),
    ),
  ).toThrow();
});

test("Calendar-only dates retain confirmed facts without inventing a time", () => {
  const article = eventDraftsFromHtml(
    page({
      ...event,
      startDate: "2026-11-20",
      image: { url: event.image },
      "@type": "https://schema.org/MusicEvent",
    }),
    "https://events.example.com/event",
    source,
    now,
  )[0];
  expect(article.contentHtml).toContain('datetime="2026-11-20"');
  expect(article.contentHtml).toContain("20 de noviembre de 2026");
  expect(article.contentHtml).toContain("no especifican la hora");
  expect(article.contentHtml).not.toContain("20:00");
  expect(article.coverImageUrl).toBe(event.image);
  expect(
    eventDraftsFromHtml(
      page({ ...event, startDate: "2026-02-30" }),
      "https://events.example.com/event",
      source,
      now,
    ),
  ).toEqual([]);
});

test("Event diagnostics identify absence and rejected fields without source prose", () => {
  const issues: string[] = [];
  eventDraftsFromHtml(
    "<html>Public page</html>",
    "https://events.example.com/event",
    source,
    now,
    (issue) => issues.push(issue),
  );
  expect(issues[0]).toContain("jsonld=0");
  eventDraftsFromHtml(
    page({ ...event, startDate: "not a date", description: "Do not retain this prose" }),
    "https://events.example.com/event",
    source,
    now,
    (issue) => issues.push(issue),
  );
  expect(issues[1]).toContain("fields=startDate");
  expect(issues.join(" ")).not.toContain("Do not retain this prose");
});

test("Own covers render real 1200x630 JPEGs with distinct bytes and validate requests", async () => {
  const data = {
    title: "Concierto de prueba",
    city: "Ciudad de México",
    venue: "Recinto de prueba",
    date: "2026-11-20",
  };
  const bytes = renderEditorialCover(data);
  const decoded = jpeg.decode(bytes);
  expect(decoded.width).toBe(1200);
  expect(decoded.height).toBe(630);
  expect(bytes.byteLength).toBeGreaterThan(1024);
  expect(bytes.byteLength).toBeLessThan(150000);
  const other = renderEditorialCover({ ...data, title: "Otro concierto" });
  expect(bytes).not.toEqual(other);
  expect(isEditorialCover(editorialCoverUrl(data))).toBe(true);
  expect(
    isEditorialCover(editorialCoverUrl(data).replace("glamouryestilo.com", "fake.example.com")),
  ).toBe(false);
  const response = editorialCoverResponse(new Request(editorialCoverUrl(data)));
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe("image/jpeg");
  expect(
    editorialCoverResponse(
      new Request("https://glamouryestilo.com/api/public/editorial-cover?v=1&data=bad"),
    ).status,
  ).toBe(400);
});

const apiEvent = {
  name: "Concierto desde API oficial",
  url: "https://www.ticketmaster.com.mx/event/fixture",
  classifications: [{ segment: { name: "Music" } }],
  dates: { start: { dateTime: "2026-11-20T02:00:00.000Z" }, status: { code: "onsale" } },
  _embedded: {
    venues: [
      {
        name: "Recinto confirmado",
        city: { name: "Ciudad de México" },
        country: { countryCode: "MX" },
      },
    ],
  },
};
test("Official API yields own copy and artwork only from complete confirmed events", () => {
  const article = ticketmasterDrafts({ _embedded: { events: [apiEvent] } }, now)[0];
  expect(article.author).toBe("Glamour & Estilo");
  expect(article.sourceName).toBe("Ticketmaster");
  expect(article.sourceUrl).toBe(apiEvent.url);
  expect(article.contentHtml).toContain("México");
  expect(isEditorialCover(article.coverImageUrl)).toBe(true);
  expect(publicationReviewReason(article)).toBe("fotografía-real-del-protagonista-pendiente");
  for (const changes of [
    { url: "https://fake.example.com/event" },
    { classifications: [{ segment: { name: "Sports" } }] },
    { dates: { ...apiEvent.dates, start: { localDate: "2026-11-20", dateTBA: true } } },
    { _embedded: { venues: [] } },
  ])
    expect(
      ticketmasterDrafts({ _embedded: { events: [{ ...apiEvent, ...changes }] } }, now),
    ).toEqual([]);
});

test("Official API cancellations remain private alerts", () => {
  const article = ticketmasterDrafts(
    {
      _embedded: {
        events: [{ ...apiEvent, dates: { ...apiEvent.dates, status: { code: "cancelled" } } }],
      },
    },
    now,
  )[0];
  expect(article.publicationMode).toBe("review");
  expect(publicationReviewReason(article)).toContain("Cambio de estado");
});

test("API collector keeps credentials out of reports and uses controlled destinations", async () => {
  const reports: string[] = [];
  const countries: string[] = [];
  const request = (async (input: URL, init: RequestInit) => {
    expect(input.origin).toBe("https://app.ticketmaster.com");
    expect(init.redirect).toBe("error");
    countries.push(input.searchParams.get("countryCode")!);
    throw new Error("URL with fixture-key: must not reach reports");
  }) as typeof fetch;
  expect(
    await collectTicketmasterDrafts((issue) => reports.push(issue), request, "fixture-key"),
  ).toEqual([]);
  expect(countries).toEqual(["MX", "US"]);
  expect(reports.join(" ")).not.toContain("fixture-key");
  countries.length = 0;
  await collectTicketmasterDrafts((issue) => reports.push(issue), request, "");
  expect(countries).toHaveLength(0);
  expect(reports.at(-1)).toContain("TICKETMASTER_API_KEY");
});

test("Auditorio adapter confines dates to the main header and verifies the venue", () => {
  const html = `<script type="application/ld+json">${JSON.stringify({ "@type": "Organization", name: "Auditorio Nacional", address: { addressRegion: "CDMX", addressCountry: "MX" } })}</script>
    <section><div class="header-titulo"><li itemprop="startDate" content="2026-11-20 20:10:30"></li><h1 itemprop="name">Artista de prueba</h1><div itemprop="location"><p itemprop="name">Auditorio Nacional</p></div></div></section>
    <li itemprop="startDate" content="2026-11-25 22:30:00"></li><div itemprop="description">Third-party description</div>`;
  const src = {
    name: "Auditorio Nacional",
    rss: "https://www.auditorio.com.mx/",
    type: "official" as const,
    category: "celebridades",
  };
  const url = "https://www.auditorio.com.mx/cartelera/2026/noviembre/prueba.html";
  const ds = officialPageDrafts(html, url, src, now);
  expect(ds).toHaveLength(1);
  expect(ds[0].contentHtml).toContain("2026-11-20");
  expect(ds[0].contentHtml).not.toContain("2026-11-25");
  expect(ds[0].contentHtml).not.toContain("20:10:30");
  expect(ds[0].contentHtml).not.toContain("Third-party description");
  expect(officialPageDrafts(html.replace('"CDMX"', '"Unknown"'), url, src, now)).toEqual([]);
});

test("OCESA adapter reads split JSON application records without executing scripts or copying prose", () => {
  const event = {
    name: "Concierto confirmado",
    eventDate: "2026-11-20T00:00:00Z",
    isDeleted: false,
    url: "/todos-los-eventos/prueba",
    venue: { name: "Recinto confirmado", city: "Mexico City", country: "Mexico" },
    mainEventInformation: "Third-party description",
  };
  const raw = `5:["props",{"events":${JSON.stringify([event, event, { ...event, isDeleted: true }, { ...event, url: "https://fake.example.com/" }])}}]`;
  const script = (chunk: string) =>
    `<script>self.__next_f.push(${JSON.stringify([1, chunk])})</script>`;
  const html =
    script(raw.slice(0, 45)) +
    script(raw.slice(45)) +
    `<script>throw new Error("Never execute scripts")</script>`;
  const src = {
    name: "OCESA",
    rss: "https://www.ocesa.com.mx/",
    type: "official" as const,
    category: "celebridades",
  };
  const ds = officialPageDrafts(
    html,
    "https://www.ocesa.com.mx/todos-los-eventos/prueba",
    src,
    now,
  );
  expect(ds).toHaveLength(1);
  expect(ds[0].contentHtml).toContain("Ciudad de México");
  expect(ds[0].contentHtml).not.toContain("Third-party description");
  expect(publicationReviewReason(ds[0])).toBe("fotografía-real-del-protagonista-pendiente");
  expect(officialPageDrafts(html, "https://fake.example.com/", src, now)).toEqual([]);
});
