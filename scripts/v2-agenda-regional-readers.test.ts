import { expect, test } from "bun:test";
import { officialFacts } from "../src/lib/v2/agenda/official-adapters";
import { candidateFromFacts } from "../src/lib/v2/agenda/parse";
import type { AgendaSource } from "../src/lib/v2/agenda/catalog";
import mexicoFixtures from "./fixtures/agenda-mexico-official-20261102.json";
const now = new Date("2026-10-31T00:00:00Z");
test("Colón calendar uses its declared year and month, keeps individual dates and named halls", () => {
  const url = "https://teatrocolon.org.ar/calendario/?a=2026&mes=11";
  const html =
    '<table id="calendar-table" data-currentyear="2026" data-currentmonth="11"></table><div class="calendar-item"><div class="day-number">05.</div><div class="day-hour">jue_20.00 hs</div><div class="category">Ballet</div><h1>Manon</h1><a href="/produccion/manon/">+ info</a></div><div class="calendar-item same-day"><div class="day-number">06.</div><div class="day-hour">vie_17.30 hs</div><div class="category">Salón Dorado</div><h1>Concierto</h1><a href="/produccion/concierto/">+ info</a></div>';
  const s = source(url, "AR", "Buenos Aires", "Teatro Colón", "America/Argentina/Buenos_Aires");
  const rows = officialFacts(html, url).map((v) => candidateFromFacts(v, s, url, now));
  expect(rows).toHaveLength(2);
  expect(rows[0]?.startsAt).toBe("2026-11-05T23:00:00.000Z");
  expect(rows[1]?.venue).toBe("Salón Dorado del Teatro Colón");
  expect(officialFacts(html.replace('data-currentyear="2026"', ""), url)).toHaveLength(0);
  expect(officialFacts(html, url.replace("mes=11", "mes=12"))).toHaveLength(0);
  expect(
    officialFacts(
      html.replaceAll("/produccion/", "https://unrelated.example.org/produccion/"),
      url,
    ),
  ).toHaveLength(0);
});
test("Telmex reads printed performance dates from the detail, never the yearless listing", () => {
  const url = "https://www.auditorio-telmex.com/evento.php?e=1328";
  const html =
    '<title>TOMBOCHIO | Auditorio Telmex</title><p class="titInfo">TOMBOCHIO</p><p class="subTitInfo">Viernes 06 Noviembre 2026 21:00 hrs<br/>Sábado 07 Noviembre 2026 20:00 hrs<br/></p>';
  const s = source(url, "MX", "Guadalajara", "Auditorio Telmex", "America/Mexico_City");
  const rows = officialFacts(html, url).map((r) => candidateFromFacts(r, s, url, now));
  expect(rows.map((r) => r?.startsAt)).toEqual([
    "2026-11-07T03:00:00.000Z",
    "2026-11-08T02:00:00.000Z",
  ]);
  expect(rows[0]?.city).toBe("Zapopan");
  expect(officialFacts(html.replaceAll("2026", ""), url)).toHaveLength(0);
  expect(officialFacts(html, "https://www.auditorio-telmex.com/programacion.php")).toHaveLength(0);
  expect(officialFacts(html, "https://unrelated.example.org/evento.php?e=1328")).toHaveLength(0);
  const invalid = officialFacts(html.replace("06 Noviembre", "31 Febrero"), url);
  expect(candidateFromFacts(invalid[0], s, url, now)).toBeNull();
});
test("the three verified Mexican venue sites share the OCESA data format and keep local source authority", () => {
  for (const fixture of mexicoFixtures) {
    const text = JSON.stringify({ events: [fixture.event] });
    const html = "<script>self.__next_f.push(" + JSON.stringify([1, text]) + ")</script>";
    const s = source(fixture.url, "MX", fixture.city, fixture.venue, "America/Mexico_City");
    const facts = officialFacts(html, fixture.url);
    const event = candidateFromFacts(facts[0], s, fixture.url, now)!;
    expect(event.city).toBe(fixture.city);
    expect(event.venue).toBe(fixture.venue);
    expect(event.startsOn).toBe(fixture.event.eventDate.slice(0, 10));
    expect(event.datePrecision).toBe("date");
    expect(event.performers.length).toBeGreaterThan(0);
    expect(new URL(event.sourceUrl).hostname).toBe(new URL(fixture.url).hostname);
    expect(officialFacts(html, "https://unrelated.example.org/evento")).toHaveLength(0);
  }
});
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
      "window.__NUXT__=" +
        JSON.stringify('<a href="/programacion/eventos/concierto/123">Concierto</a>27 nov. 2026'),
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
