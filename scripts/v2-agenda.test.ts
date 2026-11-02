import { afterEach, expect, test } from "bun:test";
import { inventory, sourceSeeds, type AgendaSource } from "../src/lib/v2/agenda/catalog";
import {
  candidateFromFacts,
  jsonLdFacts,
  rssFacts,
  icalFacts,
  localInstant,
  discoverLinks,
} from "../src/lib/v2/agenda/parse";
import {
  publicUrl,
  robotsAllows,
  verifyImage,
  fetchPublic,
} from "../src/lib/v2/agenda/transport.server";
import { collectAgendaSource } from "../src/lib/v2/agenda/collect.server";
import { eventLd } from "../src/lib/v2/seo";
import type { EventRow } from "../src/lib/v2/types";
const source: AgendaSource = {
  id: "test",
  name: "Arena oficial",
  url: "https://arena.example.org/events/rss",
  country: "MX",
  city: "Ciudad de México",
  venue: "Arena de prueba",
  timezone: "America/Mexico_City",
  format: "rss",
  enabled: true,
  cursor: 0,
  failures: 0,
};
const now = new Date("2026-10-31T00:00:00Z");
const facts = {
  "@type": "MusicEvent",
  name: "Concierto de prueba",
  url: "https://arena.example.org/eventos/concierto",
  startDate: "2027-01-10",
  image: "https://arena.example.org/foto.jpg",
  location: {
    name: "Arena de prueba",
    address: { addressLocality: "Ciudad de México", addressCountry: "MX" },
  },
};
const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
});

test("all supplied countries, cities and venues are retained, without duplicate Bill Graham or active Orfeo", () => {
  expect(new Set(inventory.map((c) => c.country)).size).toBe(17);
  expect(inventory.length).toBe(50);
  expect(inventory.flatMap((c) => c.venues).length).toBe(304);
  const sf = inventory.find((c) => c.city === "San Francisco")!;
  expect(sf.venues.filter((v) => v.name === "Bill Graham Civic Auditorium")).toHaveLength(1);
  expect(inventory.flatMap((c) => c.venues).find((v) => v.name.startsWith("Orfeo"))?.status).toBe(
    "inactive",
  );
  expect(sourceSeeds.length).toBe(26);
});
test("RSS publication date never becomes the event date", () => {
  const xml =
    "<rss><channel><item><title>Un concierto anunciado</title><link>https://arena.example.org/eventos/a</link><pubDate>Fri, 30 Oct 2026 12:00:00 GMT</pubDate></item></channel></rss>";
  expect(rssFacts(xml, source).facts).toHaveLength(0);
  expect(rssFacts(xml, source).links).toHaveLength(1);
  const explicit = xml.replace("</item>", "<ev:startdate>2027-01-10</ev:startdate></item>");
  expect(rssFacts(explicit, source).facts).toHaveLength(1);
});
test("date-only events preserve their calendar date and never claim an unannounced time", () => {
  const e = candidateFromFacts(facts, source, source.url, now)!;
  expect(e.startsAt).toBe("2027-01-10T06:00:00.000Z");
  expect(e.visibleUntil).toBe("2027-01-11T06:00:00.000Z");
  expect(e.datePrecision).toBe("date");
  const ld = eventLd({
    title: e.title,
    slug: "test",
    starts_at: e.startsAt,
    agenda_date_precision: e.datePrecision,
    agenda_starts_on: e.startsOn,
  } as EventRow) as { startDate: string };
  expect(ld.startDate).toBe("2027-01-10");
  expect(localInstant("2027-02-30", "America/Mexico_City")).toBeNull();
  expect(
    candidateFromFacts({ ...facts, startDate: "2027-02-30T20:00:00Z" }, source, source.url, now),
  ).toBeNull();
});
test("confirmed venues outside the supplied list are accepted; mismatched countries or past dates are not", () => {
  const place = {
    name: "Nuevo recinto oficial",
    address: { addressLocality: "Puebla", addressCountry: "MX" },
  };
  expect(candidateFromFacts({ ...facts, location: place }, source, source.url, now)?.venue).toBe(
    "Nuevo recinto oficial",
  );
  expect(
    candidateFromFacts(
      { ...facts, location: { name: "Arena", address: { addressCountry: "US" } } },
      source,
      source.url,
      now,
    ),
  ).toBeNull();
  expect(
    candidateFromFacts({ ...facts, startDate: "2020-01-10" }, source, source.url, now),
  ).toBeNull();
});
test("JSON-LD graph traversal is bounded and never evaluates executable scripts", () => {
  const html =
    '<script>alert(1)</script><script type="application/ld+json">' +
    JSON.stringify({ "@graph": [facts] }) +
    "</script>";
  expect(jsonLdFacts(html)).toHaveLength(1);
  expect(jsonLdFacts('<script type="application/ld+json">window.evil()</script>')).toHaveLength(0);
});
test("calendar feeds retain explicit dates, refuse recurrence guesses and disambiguate their local timezone", () => {
  const calendar =
    "BEGIN:VCALENDAR\nBEGIN:VEVENT\nSUMMARY:Una función\nDTSTART;TZID=America/Mexico_City:20270110T203000\nURL:https://arena.example.org/eventos/a\nIMAGE:https://arena.example.org/foto.jpg\nEND:VEVENT\nEND:VCALENDAR";
  const rows = icalFacts(calendar, source);
  expect(rows).toHaveLength(1);
  expect((rows[0] as { startDate: string }).startDate).toBe("2027-01-11T02:30:00.000Z");
  expect(
    icalFacts(calendar.replace("SUMMARY:", "RRULE:FREQ=WEEKLY\nSUMMARY:"), source),
  ).toHaveLength(0);
});
test("source discovery accepts only same-site public feeds and event links", () => {
  const html =
    '<link rel="alternate" type="application/rss+xml" href="/feed.xml"><a href="https://evil.example.org/event/a">wrong</a><a href="/eventos/a">right</a>';
  const links = discoverLinks(html, source.url);
  expect(links.feeds).toEqual(["https://arena.example.org/feed.xml"]);
  expect(links.details).toEqual(["https://arena.example.org/eventos/a"]);
  for (const value of [
    "https://127.0.0.1/x",
    "https://[::1]/",
    "http://arena.example.org",
    "https://user:pass@arena.example.org",
    "https://host.local/",
  ])
    expect(() => publicUrl(value)).toThrow();
});
test("robots exclusions and image MIME types are enforced", async () => {
  expect(
    robotsAllows("User-agent: *\nDisallow: /private\nAllow: /private/open", "/private/open"),
  ).toBe(true);
  expect(robotsAllows("User-agent: *\nDisallow: /events", "/events/rss")).toBe(false);
  globalThis.fetch = Object.assign(
    async () =>
      new Response("<html>not an image</html>", { headers: { "content-type": "text/html" } }),
    { preconnect: originalFetch.preconnect },
  ) as typeof fetch;
  expect(await verifyImage("https://arena.example.org/image.jpg")).toBe(false);
});
test("the RSS collector follows the linked event and uses its specific photo, not the publication date", async () => {
  const futureDay = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  globalThis.fetch = Object.assign(
    async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("robots.txt")) return new Response("User-agent: *\nAllow: /");
      if (url.endsWith("/events/rss"))
        return new Response(
          "<rss><channel><item><title>Concierto de prueba</title><link>https://arena.example.org/eventos/concierto</link><pubDate>Fri, 30 Oct 2026 12:00:00 GMT</pubDate></item></channel></rss>",
          { headers: { "content-type": "application/rss+xml" } },
        );
      return new Response(
        '<script type="application/ld+json">' +
          JSON.stringify({ ...facts, startDate: futureDay }) +
          "</script>",
        { headers: { "content-type": "text/html" } },
      );
    },
    { preconnect: originalFetch.preconnect },
  ) as typeof fetch;
  const collection = await collectAgendaSource(source);
  expect(collection.candidates).toHaveLength(1);
  expect(collection.candidates[0].image).toBe(facts.image);
  expect(collection.candidates[0].startsOn).toBe(futureDay);
});

test("photo identity and licenses reject unrelated people, noncommercial restrictions and generated graphics", async () => {
  const { verifiedIdentity, openImageLicense, commonsPhoto } =
    await import("../src/lib/v2/agenda/photos.server");
  const musician = {
    labels: { es: { value: "Gloria Trevi" } },
    claims: { P106: [{ mainsnak: { datavalue: { value: { id: "Q177220" } } } }] },
  };
  expect(verifiedIdentity(musician, "Gloria Trevi", "artist", "MX")).toBe(true);
  expect(verifiedIdentity(musician, "Gloria Estefan", "artist", "MX")).toBe(false);
  expect(openImageLicense("https://creativecommons.org/licenses/by-sa/4.0/")).toBeTruthy();
  expect(openImageLicense("https://creativecommons.org/licenses/by-nc/4.0/")).toBeNull();
  const data = {
    mime: "image/jpeg",
    thumburl: "https://upload.wikimedia.org/photo.jpg",
    extmetadata: {
      LicenseUrl: { value: "https://creativecommons.org/licenses/by/2.0/" },
      Artist: { value: "Fotógrafo" },
      ObjectName: { value: "Concierto" },
    },
  };
  expect(
    commonsPhoto(
      data,
      "Gloria Trevi",
      "artist",
      "https://commons.wikimedia.org/wiki/File:Photo.jpg",
    )?.caption,
  ).toContain("archivo");
  expect(
    commonsPhoto(
      {
        ...data,
        extmetadata: { ...data.extmetadata, ObjectName: { value: "AI-generated poster" } },
      },
      "Gloria Trevi",
      "artist",
      "https://commons.wikimedia.org/wiki/File:Photo.jpg",
    ),
  ).toBeNull();
});

test("a photo of a different band at the venue cannot become the venue cover", async () => {
  const { commonsPhoto } = await import("../src/lib/v2/agenda/photos.server");
  const data = {
    mime: "image/jpeg",
    url: "https://upload.wikimedia.org/band.jpg",
    extmetadata: {
      LicenseUrl: { value: "https://creativecommons.org/licenses/by-sa/4.0/" },
      Artist: { value: "Fotógrafo" },
      ObjectName: { value: "Guillotina" },
      ImageDescription: { value: "Guillotina en el Teatro Metropólitan" },
    },
  };
  expect(
    commonsPhoto(
      data,
      "Teatro Metropólitan",
      "venue",
      "https://commons.wikimedia.org/wiki/File:Band.jpg",
    ),
  ).toBeNull();
  expect(
    commonsPhoto(
      {
        ...data,
        extmetadata: {
          ...data.extmetadata,
          ObjectName: { value: "Fachada del Teatro Metropólitan" },
          ImageDescription: { value: "Exterior del edificio" },
        },
      },
      "Teatro Metropólitan",
      "venue",
      "https://commons.wikimedia.org/wiki/File:Building.jpg",
    )?.caption,
  ).toContain("recinto");
});

test("robots wildcard matching is bounded and respects end anchors", () => {
  expect(robotsAllows("User-agent: *\nDisallow: /*private$", "/foo/private")).toBe(false);
  expect(robotsAllows("User-agent: *\nDisallow: /*private$", "/foo/private/open")).toBe(true);
  expect(
    robotsAllows("User-agent: *\nDisallow: /" + "*a".repeat(1000) + "b", "/" + "a".repeat(2000)),
  ).toBe(true);
});

test("an official RSS can provide dates and an external ticket link without treating the ticket site as the source", () => {
  const xml =
    "<rss><channel><item><title>Concierto de prueba</title><link>https://tickets.example.org/123</link><ev:startdate>2027-01-10</ev:startdate></item></channel></rss>";
  const rss = rssFacts(xml, source);
  expect(rss.facts).toHaveLength(1);
  expect(rss.links).toHaveLength(0);
  const event = candidateFromFacts(rss.facts[0], source, source.url, now)!;
  expect(event.sourceUrl).toBe(source.url);
  expect(event.ticketUrl).toBe("https://tickets.example.org/123");
});

test("OCESA parses server data without browser globals and preserves explicit cancellation status", async () => {
  const { officialFacts } = await import("../src/lib/v2/agenda/official-adapters");
  const row = {
    name: "Concierto de prueba",
    eventDate: "2027-05-10T00:00:00Z",
    isDeleted: false,
    url: "/todos-los-eventos/prueba",
    venue: { name: "Teatro Metropólitan", city: "Mexico City", country: "Mexico" },
  };
  const markup = (event: object) =>
    "<script>self.__next_f.push(" +
    JSON.stringify([1, JSON.stringify({ events: [event] })]) +
    ")</script>";
  const normal = officialFacts(markup(row), "https://www.ocesa.com.mx/");
  expect(normal).toHaveLength(1);
  expect((normal[0] as Record<string, unknown>).eventStatus).toBeUndefined();
  const cancelled = officialFacts(
    markup({ ...row, mainEventInformation: "Concierto cancelado" }),
    "https://www.ocesa.com.mx/",
  );
  expect((cancelled[0] as Record<string, unknown>).eventStatus).toBe(
    "https://schema.org/EventCancelled",
  );
});

test("Auditorio-style HTML bases resolve detail URLs correctly but cannot authorize another host", () => {
  const links = discoverLinks(
    '<base href="https://www.auditorio.com.mx/"><a href="cartelera/2027/enero/prueba.html">Prueba</a>',
    "https://www.auditorio.com.mx/cartelera/",
  );
  expect(links.details).toContain("https://www.auditorio.com.mx/cartelera/2027/enero/prueba.html");
  const unsafe = discoverLinks(
    '<base href="https://foreign.example.org/"><a href="eventos/a">Prueba</a>',
    source.url,
  );
  expect(unsafe.details.every((url) => url.startsWith("https://arena.example.org/"))).toBe(true);
});

test("postponements announced explicitly in official RSS titles are not displayed as scheduled", () => {
  const xml =
    "<rss><channel><item><title>Karan Aujla - Postponed</title><link>https://arena.example.org/eventos/karan</link><ev:startdate>2027-01-10</ev:startdate></item></channel></rss>";
  const facts = rssFacts(xml, source).facts;
  expect(candidateFromFacts(facts[0], source, source.url, now)?.status).toBe("postponed");
});

test("large official RSS feeds are read within an explicit eight-megabyte limit", async () => {
  let padding = 2_100_000;
  globalThis.fetch = Object.assign(
    async (input: RequestInfo | URL) => {
      if (String(input).endsWith("robots.txt")) return new Response("User-agent: *\nAllow: /");
      return new Response("<rss><channel><!--" + "x".repeat(padding) + "--></channel></rss>", {
        headers: { "content-type": "application/rss+xml" },
      });
    },
    { preconnect: originalFetch.preconnect },
  ) as typeof fetch;
  const accepted = await collectAgendaSource(source);
  expect(accepted.checked).toBe(1);
  const advertised = await collectAgendaSource({
    ...source,
    url: "https://venue.example.org/?feed=events",
    format: "auto",
  });
  expect(advertised.checked).toBe(1);
  padding = 8_100_000;
  await expect(collectAgendaSource(source)).rejects.toThrow("source-too-large");
});

test("a retired official listing can discover its replacement RSS from the same-site homepage", async () => {
  const futureDay = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  globalThis.fetch = Object.assign(
    async (input: RequestInfo | URL) => {
      const path = new URL(String(input)).pathname;
      if (path === "/robots.txt") return new Response("User-agent: *\nAllow: /");
      if (path === "/old-programme") return new Response("Not found", { status: 404 });
      if (path === "/")
        return new Response(
          '<html><link rel="alternate" type="application/rss+xml" href="/new/rss"></html>',
          { headers: { "content-type": "text/html" } },
        );
      return new Response(
        `<rss><channel><item><title>Concierto de prueba</title><link>https://arena.example.org/eventos/concierto</link><ev:startdate>${futureDay}</ev:startdate></item></channel></rss>`,
        { headers: { "content-type": "application/rss+xml" } },
      );
    },
    { preconnect: originalFetch.preconnect },
  ) as typeof fetch;
  const result = await collectAgendaSource({
    ...source,
    url: "https://arena.example.org/old-programme",
  });
  expect(result.recoveredFrom?.status).toBe(404);
  expect(result.candidates).toHaveLength(1);
  expect(result.candidates[0].startsOn).toBe(futureDay);
});

test("source recovery cannot retry robots failures or access restrictions through another path", async () => {
  for (const status of [401, 403, 429, 500]) {
    const paths: string[] = [];
    globalThis.fetch = Object.assign(
      async (input: RequestInfo | URL) => {
        const path = new URL(String(input)).pathname;
        paths.push(path);
        return path === "/robots.txt"
          ? new Response("User-agent: *\nAllow: /")
          : new Response("Unavailable", { status });
      },
      { preconnect: originalFetch.preconnect },
    ) as typeof fetch;
    await expect(collectAgendaSource(source)).rejects.toThrow(`source-http-${status}`);
    expect(paths).not.toContain("/");
  }
  globalThis.fetch = Object.assign(async () => new Response("Forbidden", { status: 403 }), {
    preconnect: originalFetch.preconnect,
  }) as typeof fetch;
  await expect(collectAgendaSource(source)).rejects.toThrow("robots-http-403");
});

test("retired paths cannot cause a homepage read disallowed by robots", async () => {
  const paths: string[] = [];
  globalThis.fetch = Object.assign(
    async (input: RequestInfo | URL) => {
      const path = new URL(String(input)).pathname;
      paths.push(path);
      return path === "/robots.txt"
        ? new Response("User-agent: *\nDisallow: /\nAllow: /events/")
        : new Response("Not found", { status: 410 });
    },
    { preconnect: originalFetch.preconnect },
  ) as typeof fetch;
  await expect(collectAgendaSource(source)).rejects.toThrow("robots-disallowed");
  expect(paths).not.toContain("/");
});

test("malformed redirect locations are diagnosed without following a different origin", async () => {
  globalThis.fetch = Object.assign(
    async () => new Response(null, { status: 302, headers: { location: "https://[invalid" } }),
    { preconnect: originalFetch.preconnect },
  ) as typeof fetch;
  await expect(fetchPublic(source.url, source.url)).rejects.toThrow(
    "redirect-invalid-location: https://arena.example.org",
  );
  expect(() => publicUrl("https://[invalid")).toThrow("invalid-public-url");
});
