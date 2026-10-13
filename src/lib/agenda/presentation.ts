import type { EventBundle, Occurrence } from "./types";
import { editorialCoverUrl } from "../editorial/cover-data";
import { localToday } from "./policy";
const clean = (s: string) =>
  Array.from(s, (c) => (c.charCodeAt(0) < 32 || c === "<" || c === ">" ? " " : c))
    .join("")
    .trim()
    .slice(0, 200) || "Por confirmar";
export function eventImage(bundle: EventBundle) {
  return (
    bundle.event.image_url ??
    editorialCoverUrl({
      title: clean(bundle.event.name),
      venue: clean(bundle.venue.name),
      city: clean(bundle.city.name),
      date: bundle.occurrences[0]?.local_date ?? "1970-01-01",
    })
  );
}
export function priceLabel(o: Occurrence) {
  if (o.price_min === null || !o.currency) return "Consultar precios";
  const money = (v: number) =>
    new Intl.NumberFormat("es-MX", { maximumFractionDigits: 2 }).format(v);
  if (o.price_min === 0 && o.price_max === 0) return "Entrada gratuita";
  return `${o.price_max !== null && o.price_max !== o.price_min ? `${money(o.price_min)}–${money(o.price_max)}` : `Desde ${money(o.price_min)}`} ${o.currency}`;
}
export function dateLabel(o: Occurrence) {
  return (
    new Intl.DateTimeFormat("es-MX", {
      weekday: "short",
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(`${o.local_date.slice(0, 10)}T12:00:00Z`)) +
    ` · ${o.local_time?.slice(0, 5) ?? "Hora por confirmar"}`
  );
}
export function effectiveStatus(o: Occurrence) {
  if (["cancelled", "postponed"].includes(o.status)) return o.status;
  return o.local_date < localToday(o.time_zone) ? "finished" : o.status;
}
export function eventStructuredData(b: EventBundle) {
  const statuses: Record<string, string> = {
    confirmed: "EventScheduled",
    rescheduled: "EventRescheduled",
    postponed: "EventPostponed",
    cancelled: "EventCancelled",
    finished: "EventScheduled",
  };
  const build = (o: Occurrence) => ({
    "@context": "https://schema.org",
    "@id": `https://glamouryestilo.com/agenda/evento/${b.event.slug}#funcion-${o.id}`,
    "@type":
      b.event.category === "concert"
        ? "MusicEvent"
        : b.event.category === "theater"
          ? "TheaterEvent"
          : b.event.category === "festival"
            ? "Festival"
            : "Event",
    name: b.event.name,
    description: b.event.description,
    url: `https://glamouryestilo.com/agenda/evento/${b.event.slug}`,
    startDate: o.start_at ?? o.local_date,
    endDate: o.end_at ?? b.event.season_end ?? undefined,
    eventStatus: `https://schema.org/${statuses[o.status]}`,
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    image: eventImage(b),
    location: {
      "@type": "Place",
      name: b.venue.name,
      address: {
        "@type": "PostalAddress",
        streetAddress: b.venue.address,
        addressLocality: b.city.name,
        addressRegion: b.city.region,
        addressCountry: b.city.country_code,
      },
      geo:
        b.venue.latitude !== null && b.venue.longitude !== null
          ? { "@type": "GeoCoordinates", latitude: b.venue.latitude, longitude: b.venue.longitude }
          : undefined,
    },
    performer: o.artists.length
      ? o.artists.map((name) => ({ "@type": "PerformingGroup", name }))
      : undefined,
    offers:
      o.ticket_url && o.price_min !== null && o.currency
        ? {
            "@type": "AggregateOffer",
            url: o.ticket_url,
            lowPrice: o.price_min,
            highPrice: o.price_max ?? undefined,
            priceCurrency: o.currency,
            availability:
              o.sales_status === "available"
                ? "https://schema.org/InStock"
                : o.sales_status === "sold_out"
                  ? "https://schema.org/SoldOut"
                  : undefined,
          }
        : undefined,
  });
  return b.occurrences.map(build);
}
