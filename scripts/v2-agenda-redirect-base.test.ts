import { expect, test } from "bun:test";
import { collectAgendaSource } from "../src/lib/v2/agenda/collect.server";
test("canonical listing redirects retain the correct root for relative concert links", async () => {
  const original = globalThis.fetch;
  const called: string[] = [];
  const origin = "https://www.auditorio.com.mx";
  const detail = origin + "/cartelera/2027/enero/prueba.html";
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    called.push(url);
    if (url.endsWith("/robots.txt")) return new Response("User-agent: *\nAllow: /");
    if (url === origin + "/cartelera/")
      return new Response(null, { status: 301, headers: { location: "/cartelera.html" } });
    const response =
      url === origin + "/cartelera.html"
        ? new Response('<html><a href="cartelera/2027/enero/prueba.html">Concierto</a></html>', {
            headers: { "content-type": "text/html" },
          })
        : url === detail
          ? new Response(
              '<html><script type="application/ld+json">' +
                JSON.stringify({
                  "@type": "MusicEvent",
                  name: "Concierto de prueba",
                  startDate: "2027-01-20T21:00:00-06:00",
                  location: {
                    name: "Auditorio Nacional",
                    address: { addressLocality: "Ciudad de México", addressCountry: "MX" },
                  },
                }) +
                "</script></html>",
              { headers: { "content-type": "text/html" } },
            )
          : new Response("missing", { status: 404 });
    Object.defineProperty(response, "url", { value: url });
    return response;
  }) as typeof fetch;
  try {
    const r = await collectAgendaSource({
      id: "fixture",
      name: "Auditorio Nacional",
      url: origin + "/cartelera/",
      country: "MX",
      city: "Ciudad de México",
      venue: "Auditorio Nacional",
      timezone: "America/Mexico_City",
      format: "auto",
      enabled: true,
      cursor: 0,
      failures: 0,
    });
    expect(called).toContain(detail);
    expect(called.some((u) => u.includes("/cartelera/cartelera/"))).toBe(false);
    expect(r.candidates).toHaveLength(1);
    expect(r.candidates[0].sourceUrl).toBe(detail);
  } finally {
    globalThis.fetch = original;
  }
});
