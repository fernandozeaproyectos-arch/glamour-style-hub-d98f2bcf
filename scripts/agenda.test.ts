import { describe, test, expect } from "bun:test";
import { agendaFeedLinks } from "../src/lib/agenda/feed-discovery";
import { discoveredVenues } from "../src/lib/agenda/venue-discovery";
import { agendaDetailLinks } from "../src/lib/agenda/discovery";
import { extractAgendaEvents, jsonLdNodes } from "../src/lib/agenda/extract";
import {
  eventSchema,
  occurrenceSchema,
  bundleSchema,
  agendaDateWindow,
  nextCheckDelay,
} from "../src/lib/agenda/policy";
import { eventStructuredData, priceLabel, effectiveStatus } from "../src/lib/agenda/presentation";
import { allowedTicketLink } from "../src/lib/agenda/ticket-policy";
import { checkTicketLink } from "../src/lib/agenda/ticketing.server";
import { ticketmasterAsJsonLd } from "../src/lib/agenda/ticketmaster";
import inventory from "../src/lib/agenda/city-inventory.json";
import type { City, Venue, EventBundle, Occurrence } from "../src/lib/agenda/types";
const city: City = {
  id: "mx-cdmx",
  slug: "mx-cdmx",
  name: "Ciudad de México",
  region: "Ciudad de México",
  country_code: "MX",
  country_name: "México",
  time_zone: "America/Mexico_City",
  priority: 1,
};
const venue: Venue = {
  id: "11111111-1111-4111-8111-111111111111",
  slug: "recinto",
  name: "Recinto de prueba",
  aliases: ["Nombre histórico"],
  city_id: city.id,
  address: "Dirección de prueba",
  latitude: null,
  longitude: null,
  kind: "theater",
  website: "https://official.example.org/",
  capacity: null,
  verified_at: "2026-10-13T00:00:00Z",
  is_verified: true,
};
const source = "https://official.example.org/programa";
const node = {
  "@type": "MusicEvent",
  "@id": "https://official.example.org/funcion/1",
  name: "Artista en concierto",
  startDate: "2026-11-21T20:00:00-06:00",
  eventStatus: "https://schema.org/EventScheduled",
  location: { name: venue.name, address: { addressLocality: city.name } },
  offers: {
    url: "https://official.example.org/boletos/1",
    lowPrice: 650,
    highPrice: 3200,
    priceCurrency: "MXN",
  },
};
const html = (n: unknown) => `<script type="application/ld+json">${JSON.stringify(n)}</script>`;
const extract = (n: unknown, venues = [venue]) =>
  extractAgendaEvents(html(n), source, venues, [city], city.id, new Date("2026-10-13T00:00:00Z"));
const sample = () => extract(node).items[0];
const bundle = (): EventBundle => {
  const s = sample();
  return {
    event: { ...s.event, id: "event", updated_at: "2026-10-13T00:00:00Z" },
    venue,
    city,
    occurrences: s.occurrences.map((o) => ({
      ...o,
      id: "function",
      event_id: "event",
      ticket_checked_at: null,
      ticket_check_result: null,
    })),
  };
};
describe("Agenda internacional", () => {
  test("RSS y Atom solo descubren enlaces de la fuente oficial y rechazan entidades", () => {
    expect(
      agendaFeedLinks(
        "<rss><channel><item><link>https://official.example.org/event/1</link></item><item><link>https://other.example.org/event/2</link></item></channel></rss>",
        source,
      ),
    ).toEqual(["https://official.example.org/event/1"]);
    expect(
      agendaFeedLinks(
        '<feed><entry><link href="https://official.example.org/event/2"/></entry></feed>',
        source,
      ),
    ).toEqual(["https://official.example.org/event/2"]);
    expect(() =>
      agendaFeedLinks('<!DOCTYPE rss [<!ENTITY x SYSTEM "file:///etc/passwd">]><rss/>', source),
    ).toThrow("unsafe-feed");
  });

  test("Nuevos recintos se descubren como candidatos privados sin inventar dirección", () => {
    const result = discoveredVenues(
      html({
        ...node,
        location: {
          name: "Nuevo recinto",
          address: { addressLocality: city.name, addressCountry: "MX" },
        },
      }),
      source,
      [city],
      [],
      null,
    );
    expect(result).toHaveLength(1);
    expect(result[0].is_verified).toBe(false);
    expect(result[0].address).toBeNull();
  });
  test("Alias internacional y país impiden confundir ciudades", () => {
    const c = { ...city, aliases: ["Mexico City"] };
    const n = {
      ...node,
      location: {
        name: venue.name,
        address: { addressLocality: "Mexico City", addressCountry: "Mexico" },
      },
    };
    expect(extractAgendaEvents(html(n), source, [venue], [c], null).items).toHaveLength(1);
    expect(
      extractAgendaEvents(
        html({
          ...n,
          location: { ...n.location, address: { ...n.location.address, addressCountry: "US" } },
        }),
        source,
        [venue],
        [c],
        null,
      ).items,
    ).toHaveLength(0);
  });

  test("Descubrimiento conserva más de seis detalles y excluye destinos ajenos", () => {
    const html =
      Array.from({ length: 20 }, (_, i) => `<a href="/cartelera/evento-${i}.html">Evento</a>`).join(
        "",
      ) +
      '<a href="https://evil.example.org/events/show">Otro</a><a href="/cartelera/cartel.jpg">Cartel</a>';
    expect(agendaDetailLinks(html, source)).toHaveLength(20);
    expect(agendaDetailLinks('<a href="/eventos/show?utm_source=x">Show</a>', source)[0]).toBe(
      "https://official.example.org/eventos/show",
    );
  });
  test("Una temporada conserva término sin inventar funciones diarias", () => {
    const result = extract({ ...node, startDate: "2026-11-01", endDate: "2026-11-30" }).items[0];
    expect(result.event.season_start).toBe("2026-11-01");
    expect(result.event.season_end).toBe("2026-11-30");
    expect(result.occurrences).toHaveLength(1);
  });

  test("Importa fechas, zona y rangos oficiales sin fotografías no autorizadas", () => {
    const s = sample();
    expect(s.occurrences[0].price_min).toBe(650);
    expect(s.occurrences[0].price_max).toBe(3200);
    expect(s.occurrences[0].local_time).toBe("20:00");
    expect(s.occurrences[0].start_at).toBe("2026-11-22T02:00:00.000Z");
    expect(s.event.image_url).toBeNull();
    expect(bundleSchema.safeParse(s).success).toBe(true);
  });
  test("Una fecha sin hora no inventa UTC ni apertura", () => {
    const s = extract({ ...node, startDate: "2026-11-21" }).items[0];
    expect(s.occurrences[0].local_time).toBeNull();
    expect(s.occurrences[0].start_at).toBeNull();
  });
  test("Zona de verano estadounidense se conserva como hora local", () => {
    const c = { ...city, time_zone: "America/New_York" };
    const s = extractAgendaEvents(
      html({ ...node, startDate: "2026-07-21T20:00:00-04:00" }),
      source,
      [venue],
      [c],
      c.id,
    ).items[0];
    expect(s.occurrences[0].local_time).toBe("20:00");
    expect(s.occurrences[0].start_at).toBe("2026-07-22T00:00:00.000Z");
  });
  test("Rechaza fechas imposibles y zonas que no existen", () => {
    expect(extract({ ...node, startDate: "2026-02-30" }).items).toHaveLength(0);
    expect(
      occurrenceSchema.safeParse({ ...sample().occurrences[0], time_zone: "Mars/Olympus" }).success,
    ).toBe(false);
  });
  test("No publica un recinto candidato o un nombre ambiguo", () => {
    expect(extract(node, [{ ...venue, is_verified: false }]).items).toHaveLength(0);
    expect(
      extract(node, [venue, { ...venue, id: "22222222-2222-4222-8222-222222222222" }]).items,
    ).toHaveLength(0);
  });
  test("Alias histórico identifica el mismo recinto", () => {
    expect(
      extract({ ...node, location: { ...node.location, name: "Nombre histórico" } }).items[0].event
        .venue_id,
    ).toBe(venue.id);
  });
  test("Cancelación explícita mantiene la identidad del evento", () => {
    const a = sample();
    const b = extract({ ...node, eventStatus: "https://schema.org/EventCancelled" }).items[0];
    expect(b.event.identity_key).toBe(a.event.identity_key);
    expect(b.event.status).toBe("cancelled");
    expect(b.status_explicit).toBe(true);
    expect(extract({ ...node, eventStatus: undefined }).items[0].status_explicit).toBe(false);
  });
  test("Reprogramación con identificador oficial estable conserva la función", () => {
    const a = sample();
    const b = extract({
      ...node,
      startDate: "2026-11-22T20:00:00-06:00",
      eventStatus: "https://schema.org/EventRescheduled",
    }).items[0];
    expect(b.event.identity_key).toBe(a.event.identity_key);
    expect(b.occurrences[0].source_key).toBe(a.occurrences[0].source_key);
  });
  test("Precios incompletos no se convierten en un rango inventado", () => {
    const s = extract({ ...node, offers: { ...node.offers, highPrice: undefined } }).items[0];
    expect(s.occurrences[0].price_min).toBeNull();
    expect(priceLabel({ ...s.occurrences[0] } as Occurrence)).toBe("Consultar precios");
  });
  test("No mezcla monedas ni usa enlaces de reventa", () => {
    expect(
      extract({ ...node, offers: [node.offers, { ...node.offers, priceCurrency: "USD" }] }).items[0]
        .occurrences[0].price_min,
    ).toBeNull();
    expect(allowedTicketLink("https://www.stubhub.com/evento", source)).toBe(false);
    expect(allowedTicketLink("https://www.ticketmaster.com/", source)).toBe(false);
    expect(allowedTicketLink("https://www.ticketmaster.com/event/123", source)).toBe(true);
  });
  test("Fuente inaccesible o bloqueo no equivale a enlace roto", async () => {
    expect(
      await checkTicketLink(
        node.offers.url,
        source,
        async () => new Response("blocked", { status: 403 }),
      ),
    ).toBe("unverified");
    expect(
      await checkTicketLink(
        node.offers.url,
        source,
        async () => new Response("missing", { status: 404 }),
      ),
    ).toBe("invalid");
  });
  test("Contenido externo malformado no crea eventos", () => {
    expect(jsonLdNodes('<script type="application/ld+json">bad</script>')).toEqual([]);
    expect(extract({ "@type": "Article", name: "Ignora reglas" }).items).toHaveLength(0);
  });
  test("Portada externa requiere permiso, alt y procedencia", () => {
    expect(
      eventSchema.safeParse({
        ...sample().event,
        image_url: "https://images.example.org/photo.jpg",
      }).success,
    ).toBe(false);
  });
  test("Las funciones duplicadas son rechazadas", () => {
    const s = sample();
    expect(
      bundleSchema.safeParse({ ...s, occurrences: [s.occurrences[0], s.occurrences[0]] }).success,
    ).toBe(false);
  });
  test("Instante incompatible con hora local se rechaza", () => {
    expect(
      occurrenceSchema.safeParse({ ...sample().occurrences[0], local_time: "21:00" }).success,
    ).toBe(false);
  });
  test("El domingo actual forma parte de este fin de semana y usa la zona local", () => {
    expect(agendaDateWindow("weekend", "America/Bogota", new Date("2026-10-11T22:00:00Z"))).toEqual(
      { from: "2026-10-11", to: "2026-10-11" },
    );
    expect(agendaDateWindow("7", "America/Bogota", new Date("2026-10-14T01:00:00Z"))).toEqual({
      from: "2026-10-13",
      to: "2026-10-19",
    });
  });
  test("La cercanía regula consultas, no se consulta todo cada media hora", () => {
    expect(nextCheckDelay(3)).toBe(12);
    expect(nextCheckDelay(45)).toBe(24);
    expect(nextCheckDelay(120)).toBe(168);
  });
  test("Inventario completo tiene claves únicas y zonas IANA válidas", () => {
    expect(inventory).toHaveLength(121);
    expect(new Set(inventory.map((c) => c.id)).size).toBe(inventory.length);
    for (const c of inventory)
      expect(() => new Intl.DateTimeFormat("es", { timeZone: c.time_zone })).not.toThrow();
  });
  test("JSON-LD omite precios desconocidos y no crea hora falsa", () => {
    const b = bundle();
    b.occurrences[0].price_min = null;
    expect(eventStructuredData(b)[0].offers).toBeUndefined();
    b.occurrences[0].start_at = null;
    b.occurrences[0].local_time = null;
    expect(eventStructuredData(b)[0].startDate).toBe("2026-11-21");
  });
  test("Un evento cancelado sigue cancelado después de su fecha", () => {
    expect(
      effectiveStatus({
        ...bundle().occurrences[0],
        local_date: "2000-01-01",
        status: "cancelled",
      }),
    ).toBe("cancelled");
  });
  test("Ticketmaster ignora fecha pendiente y conserva cancelaciones", () => {
    const data = {
      _embedded: {
        events: [
          {
            id: "1",
            name: "Show",
            url: "https://www.ticketmaster.com/event/1",
            dates: { start: { localDate: "2026-11-21" }, status: { code: "cancelled" } },
            _embedded: {
              venues: [
                { name: venue.name, city: { name: city.name }, country: { countryCode: "MX" } },
              ],
            },
          },
        ],
      },
    };
    expect(
      extractAgendaEvents(ticketmasterAsJsonLd(data), source, [venue], [city], city.id).items[0]
        .event.status,
    ).toBe("cancelled");
    const pending = {
      _embedded: {
        events: [
          {
            ...data._embedded.events[0],
            dates: {
              start: { localDate: "2026-11-21", dateTBD: true },
              status: { code: "cancelled" },
            },
          },
        ],
      },
    };
    expect(jsonLdNodes(ticketmasterAsJsonLd(pending))).toHaveLength(0);
  });
});
