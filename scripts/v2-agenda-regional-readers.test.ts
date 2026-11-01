import { expect, test } from "bun:test";
import { officialFacts } from "../src/lib/v2/agenda/official-adapters";
import { candidateFromFacts } from "../src/lib/v2/agenda/parse";
import type { AgendaSource } from "../src/lib/v2/agenda/catalog";
const now = new Date("2026-10-31T00:00:00Z");
function source(
  url: string,
  country: string,
  city: string,
  venue: string,
  timezone: string,
): AgendaSource {
  return {
    id: "fixture",
    name: venue,
    url,
    country,
    city,
    venue,
    timezone,
    format: "auto",
    enabled: true,
    cursor: 0,
    failures: 0,
  };
}
test("Medellín printed explicit dates survive the v2 port and www alias with local time", () => {
  const html =
    '<a href="/programacion/eventos/concierto/123">Concierto de c&aacute;mara</a><p>vie. 27 nov. 2026 - 19:00</p>';
  const s = source(
    "https://www.teatrometropolitano.com/",
    "CO",
    "Medellín",
    "Teatro Metropolitano de Medellín",
    "America/Bogota",
  );
  const rows = officialFacts(html, s.url);
  expect(rows).toHaveLength(1);
  const event = candidateFromFacts(rows[0], s, s.url, now)!;
  expect(event.city).toBe("Medellín");
  expect(event.title).toBe("Concierto de cámara");
  expect(event.startsAt).toBe("2026-11-28T00:00:00.000Z");
  expect(event.sourceUrl).toBe(
    "https://www.teatrometropolitano.com/programacion/eventos/concierto/123",
  );
  expect(officialFacts(html, "https://copy.example.org/")).toHaveLength(0);
});
test("Medellín neither invents a year nor re-emits dates from executable Nuxt data", () => {
  expect(
    officialFacts(
      '<a href="/programacion/eventos/concierto/123">Concierto</a><p>27 nov. - 19:00</p>',
      "https://teatrometropolitano.com/",
    ),
  ).toHaveLength(0);
  expect(
    officialFacts(
      'window.__NUXT__="<a href=\"/programacion/eventos/concierto/123\">Concierto</a>27 nov. 2026"',
      "https://teatrometropolitano.com/",
    ),
  ).toHaveLength(0);
});
test("Lima cards keep their explicit calendar date without inventing a show time", () => {
  const html =
    '<div class="card-body"><h3><a href="/evento/gala">Gala del teatro</a></h3><time>14 Nov 2026</time></div>';
  const s = source(
    "https://granteatronacional.pe/",
    "PE",
    "Lima",
    "Gran Teatro Nacional del Perú",
    "America/Lima",
  );
  const rows = officialFacts(html, s.url);
  expect(rows).toHaveLength(1);
  const event = candidateFromFacts(rows[0], s, s.url, now)!;
  expect(event.startsOn).toBe("2026-11-14");
  expect(event.datePrecision).toBe("date");
  expect(event.venue).toBe("Gran Teatro Nacional del Perú");
  expect(officialFacts(html, "https://copy.example.org/")).toHaveLength(0);
});
test("invalid or missing printed dates remain outside the public agenda", () => {
  const s = source(
    "https://granteatronacional.pe/",
    "PE",
    "Lima",
    "Gran Teatro Nacional del Perú",
    "America/Lima",
  );
  const html =
    '<div class="card-body"><h3><a href="/evento/gala">Gala</a></h3><time>31 Feb 2027</time></div>';
  const rows = officialFacts(html, s.url);
  expect(candidateFromFacts(rows[0], s, s.url, now)).toBeNull();
  expect(officialFacts(html.replace("31 Feb 2027", "Fecha por confirmar"), s.url)).toHaveLength(0);
});
test("Santander retains each printed performance and its actual Zapopan venue", () => {
  const html =
    '<h1>Concierto sinfónico</h1><div class="fecha-info"><p class="fecha">15 nov 2026 21:00 h</p></div><div class="fecha-info"><p class="fecha">16 nov 2026 20:00 h</p></div>';
  const s = source(
    "https://www.conjuntosantander.com/espectaculo/prueba",
    "MX",
    "Guadalajara",
    "Conjunto Santander de las Artes Escénicas",
    "America/Mexico_City",
  );
  const rows = officialFacts(html, s.url);
  expect(rows).toHaveLength(2);
  const events = rows.map((f) => candidateFromFacts(f, s, s.url, now)!);
  expect(events.map((e) => e.startsOn)).toEqual(["2026-11-15", "2026-11-16"]);
  expect(events[0].city).toBe("Zapopan");
});
