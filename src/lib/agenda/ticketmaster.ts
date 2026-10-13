import { publicHttpsUrl } from "../editorial/policy";
type Node = Record<string, unknown>;
const obj = (v: unknown): Node =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Node) : {};
const list = (v: unknown) => (Array.isArray(v) ? v : []);
const statuses: Record<string, string> = {
  onsale: "EventScheduled",
  offsale: "EventScheduled",
  cancelled: "EventCancelled",
  postponed: "EventPostponed",
  rescheduled: "EventRescheduled",
};
export function ticketmasterAsJsonLd(value: unknown) {
  const events = list(obj(obj(value)._embedded).events);
  const nodes = [];
  for (const raw of events) {
    const e = obj(raw);
    const dates = obj(e.dates),
      start = obj(dates.start),
      status = obj(dates.status);
    if (start.dateTBA || start.dateTBD || !statuses[String(status.code)]) continue;
    const v = obj(list(obj(e._embedded).venues)[0]);
    if (!v.name) continue;
    const classes = list(e.classifications).map(obj);
    const segment = String(obj(classes[0]?.segment).name ?? "");
    if (segment === "Sports") continue;
    const type =
      segment === "Music" ? "MusicEvent" : segment === "Arts & Theatre" ? "TheaterEvent" : "Event";
    const url = String(e.url ?? "");
    if (
      !publicHttpsUrl(url) ||
      !/(^|\.)ticketmaster\.(com|com\.mx|cl|com\.br|com\.ar|co)$/.test(new URL(url).hostname)
    )
      continue;
    const prices = list(e.priceRanges).map(obj);
    const sameCurrency = prices.length && prices.every((p) => p.currency === prices[0].currency);
    const price = sameCurrency
      ? {
          lowPrice: Math.min(...prices.map((p) => Number(p.min))),
          highPrice: Math.max(...prices.map((p) => Number(p.max))),
          priceCurrency: prices[0].currency,
        }
      : {};
    nodes.push({
      "@type": type,
      "@id": url,
      name: e.name,
      genre: classes
        .map((c) => String(obj(c.genre).name ?? ""))
        .filter((n) => n && n !== "Undefined"),
      startDate: start.dateTime ?? start.localDate,
      eventStatus: `https://schema.org/${statuses[String(status.code)]}`,
      url,
      location: {
        name: v.name,
        url: v.url,
        geo: {
          latitude: Number(obj(v.location).latitude),
          longitude: Number(obj(v.location).longitude),
        },
        address: {
          streetAddress: obj(v.address).line1,
          postalCode: v.postalCode,
          addressLocality: obj(v.city).name,
          addressCountry: obj(v.country).countryCode,
        },
      },
      performer: list(obj(e._embedded).attractions).map((a) => ({ name: obj(a).name })),
      offers: { url, ...price },
    });
  }
  return `<script type="application/ld+json">${JSON.stringify(nodes).replace(/</g, "\\u003c")}</script>`;
}
