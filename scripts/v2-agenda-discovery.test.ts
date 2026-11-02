import { afterEach, expect, test } from "bun:test";
import {
  discoverVenueWebsite,
  needsOfficialSourceRefresh,
} from "../src/lib/v2/agenda/discover.server";
import { collectAgendaSource } from "../src/lib/v2/agenda/collect.server";
const original = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = original;
});
const claim = (value: unknown) => ({ mainsnak: { datavalue: { value } } });
test("linked venues re-enter source discovery only after a newer source failure; paused sources are preserved", () => {
  const venue = { discovery_checked_at: "2026-10-31T21:00:00Z" };
  const failure = {
    enabled: true,
    last_error: "cross-origin-redirect: https://official.example.org",
    last_checked_at: "2026-10-31T23:00:00Z",
  };
  expect(needsOfficialSourceRefresh(venue, failure)).toBe(true);
  expect(needsOfficialSourceRefresh(venue, { ...failure, enabled: false })).toBe(false);
  expect(
    needsOfficialSourceRefresh(venue, { ...failure, last_checked_at: "2026-10-30T23:00:00Z" }),
  ).toBe(false);
  expect(
    needsOfficialSourceRefresh(venue, { ...failure, last_error: "no-structured-events" }),
  ).toBe(false);
  expect(needsOfficialSourceRefresh(venue, { ...failure, last_error: null })).toBe(false);
});
test("cached Mexican websites preserve the venue municipality rather than substituting its metro centre", async () => {
  const telmex = await discoverVenueWebsite({
    country: "MX",
    city: "Guadalajara",
    name: "Auditorio Telmex",
  });
  const bbva = await discoverVenueWebsite({
    country: "MX",
    city: "Monterrey",
    name: "Estadio BBVA",
  });
  expect(telmex?.city).toBe("Zapopan");
  expect(bbva?.city).toBe("Guadalupe");
});
const entity = {
  id: "Q1000",
  labels: { es: { value: "Teatro de Prueba" } },
  aliases: {},
  claims: {
    P31: [claim({ id: "Q24354" })],
    P17: [claim({ id: "Q739" })],
    P131: [claim({ id: "Q2000" })],
    P856: [claim("https://venue.example.org/")],
  },
};
function install(entityValue: unknown) {
  globalThis.fetch = Object.assign(
    async (input: string | URL | Request) => {
      const url = new URL(
        typeof input === "string" ? input : input instanceof URL ? input.href : input.url,
      );
      const params = url.searchParams;
      return Response.json(
        params.get("action") === "wbsearchentities"
          ? { search: [{ id: "Q1000" }] }
          : params.get("ids") === "Q1000"
            ? { entities: { Q1000: entityValue } }
            : { entities: { Q2000: { labels: { es: { value: "Medellín" } }, claims: {} } } },
      );
    },
    { preconnect: original.preconnect },
  ) as typeof fetch;
}
test("official websites require exact venue, country and city evidence", async () => {
  install(entity);
  const found = await discoverVenueWebsite({
    name: "Teatro de Prueba",
    country: "CO",
    city: "Medellín",
  });
  expect(found?.url).toBe("https://venue.example.org/");
  expect(
    await discoverVenueWebsite({ name: "Teatro de Prueba", country: "CO", city: "Bogotá" }),
  ).toBeNull();
  expect(
    await discoverVenueWebsite({ name: "Teatro de Prueba", country: "MX", city: "Medellín" }),
  ).toBeNull();
  expect(
    await discoverVenueWebsite({ name: "Otro Teatro", country: "CO", city: "Medellín" }),
  ).toBeNull();
}, 30000);
test("ambiguous sites and social media accounts stay in review", async () => {
  install({
    ...entity,
    claims: {
      ...entity.claims,
      P856: [claim("https://one.example.org/"), claim("https://two.example.org/")],
    },
  });
  expect(
    await discoverVenueWebsite({ name: "Teatro de Prueba", country: "CO", city: "Medellín" }),
  ).toBeNull();
  install({
    ...entity,
    claims: { ...entity.claims, P856: [claim("https://www.facebook.com/venue")] },
  });
  expect(
    await discoverVenueWebsite({ name: "Teatro de Prueba", country: "CO", city: "Medellín" }),
  ).toBeNull();
}, 30000);
test("RSS and calendar detail discovery persists across passes instead of restarting at the homepage", async () => {
  globalThis.fetch = Object.assign(
    async (input: string | URL | Request) => {
      const url = new URL(
        typeof input === "string" ? input : input instanceof URL ? input.href : input.url,
      );
      if (url.pathname === "/robots.txt") return new Response("User-agent: *\nAllow: /");
      if (url.pathname === "/")
        return new Response(
          '<html><a href="/calendar/">Calendar</a><a href="/feed/">RSS</a></html>',
          { headers: { "content-type": "text/html" } },
        );
      if (url.pathname === "/feed/")
        return new Response(
          "<rss><channel><item><title>Concierto</title><link>https://venue.example.org/events/live</link><pubDate>Fri, 01 Jan 2027 00:00:00 GMT</pubDate></item></channel></rss>",
        );
      return new Response("<html></html>", { headers: { "content-type": "text/html" } });
    },
    { preconnect: original.preconnect },
  ) as typeof fetch;
  const source = {
    id: "a",
    name: "Prueba",
    url: "https://venue.example.org/",
    country: "CO",
    city: "Medellín",
    venue: "Teatro",
    timezone: "America/Bogota",
    format: "auto" as const,
    enabled: true,
    cursor: 0,
    failures: 0,
    pending_urls: [],
  };
  const first = await collectAgendaSource(source);
  expect(first.pendingUrls).toContain("https://venue.example.org/events/live");
  expect(first.candidates).toHaveLength(0); // pubDate cannot supply an event start.
  const second = await collectAgendaSource({
    ...source,
    pending_urls: first.pendingUrls,
    cursor: first.cursor,
  });
  expect(second.checked).toBeGreaterThan(1);
  expect(second.pendingUrls).toContain("https://venue.example.org/events/live");
});
