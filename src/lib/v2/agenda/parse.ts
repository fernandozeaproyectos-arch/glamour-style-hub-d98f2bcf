import { parseFeed } from "../ingest/rss";
import { stripHtml } from "../ingest/text";
import { norm, timezoneFor, canonicalCity, type AgendaSource } from "./catalog";
import { publicUrl, sameOrigin } from "./transport.server";
export interface EventCandidate {
  timezone?: string;
  performers: string[];
  imageLicense: string | null;
  imageCredit: string | null;
  title: string;
  sourceUrl: string;
  startsAt: string;
  endsAt: string | null;
  startsOn: string;
  datePrecision: "date" | "datetime";
  visibleUntil: string;
  country: string;
  city: string;
  venue: string;
  image: string | null;
  ticketUrl: string | null;
  category: string;
  status: "scheduled" | "cancelled" | "postponed";
}
type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {};
const str = (v: unknown): string => (typeof v === "string" ? stripHtml(v).trim() : "");
const urlOf = (v: unknown, base: string): string | null => {
  try {
    return publicUrl(str(v), base).href;
  } catch {
    return null;
  }
};
const imageOf = (v: unknown, base: string): string | null => {
  if (Array.isArray(v)) return imageOf(v[0], base);
  return urlOf(typeof v === "object" ? obj(v).url || obj(v).contentUrl : v, base);
};
/** Converts an explicitly local calendar value using the configured venue time zone, including DST. */
export function localInstant(value: string, timezone: string): string | null {
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/);
  if (!m) return null;
  const parts = m.slice(1).map((x) => Number(x || 0));
  const [y, mo, d, h, mi, se] = parts;
  const target = Date.UTC(y, mo - 1, d, h, mi, se);
  const valid = new Date(target);
  if (
    valid.getUTCFullYear() !== y ||
    valid.getUTCMonth() !== mo - 1 ||
    valid.getUTCDate() !== d ||
    h > 23 ||
    mi > 59 ||
    se > 59
  )
    return null;
  try {
    const fmt = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    let guess = target;
    for (let n = 0; n < 4; n++) {
      const p = Object.fromEntries(
        fmt
          .formatToParts(new Date(guess))
          .filter((p) => p.type !== "literal")
          .map((p) => [p.type, Number(p.value)]),
      );
      const projected = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
      const delta = target - projected;
      if (!delta) return new Date(guess).toISOString();
      guess += delta;
    }
  } catch {
    /* invalid or nonexistent local wall time is not guessed */
  }
  return null;
}
function nextDay(date: string): string {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}
function countryCode(value: unknown, fallback: string): string {
  const v = str(typeof value === "object" ? obj(value).name : value);
  if (/^[A-Z]{2}$/.test(v)) return v;
  const names: Record<string, string> = {
    mexico: "MX",
    "united states": "US",
    usa: "US",
    "estados unidos": "US",
    canada: "CA",
    argentina: "AR",
    brasil: "BR",
    brazil: "BR",
    chile: "CL",
    colombia: "CO",
    peru: "PE",
    "puerto rico": "PR",
    uruguay: "UY",
    ecuador: "EC",
    bolivia: "BO",
    "costa rica": "CR",
    panama: "PA",
    paraguay: "PY",
    "republica dominicana": "DO",
    venezuela: "VE",
  };
  return names[norm(v)] || (!v ? fallback : "");
}
export function candidateFromFacts(
  raw: unknown,
  source: AgendaSource,
  pageUrl: string,
  now = new Date(),
): EventCandidate | null {
  if (!sameOrigin(pageUrl, source.url)) return null;
  const e = obj(raw);
  const types = [e["@type"]].flat().filter((x) => typeof x === "string") as string[];
  if (
    !types.some((t) =>
      /^(?:Event|MusicEvent|TheaterEvent|DanceEvent|ComedyEvent|Festival|ExhibitionEvent|ScreeningEvent|VisualArtsEvent|LiteraryEvent|EducationEvent|BusinessEvent)$/.test(
        t,
      ),
    )
  )
    return null;
  const title = str(e.name);
  if (title.length < 3 || title.length > 300) return null;
  if (Array.isArray(e.location) && e.location.length !== 1) return null;
  const location = obj(Array.isArray(e.location) ? e.location[0] : e.location),
    address = obj(location.address);
  if (
    str(location["@type"]) === "VirtualLocation" ||
    str(e.eventAttendanceMode) === "https://schema.org/OnlineEventAttendanceMode"
  )
    return null;
  const venue = str(location.name) || source.venue || "";
  const city = canonicalCity(source.country, str(address.addressLocality) || source.city || "");
  const country = countryCode(address.addressCountry, source.country);
  if (!venue || venue.length > 240 || !city || city.length > 120 || country !== source.country)
    return null;
  const timezone = timezoneFor(country, city, source.timezone);
  const rawDate = str(e.startDate);
  const calendar = rawDate.slice(0, 10);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(calendar) ||
    !Number.isFinite(Date.parse(calendar)) ||
    new Date(calendar).toISOString().slice(0, 10) !== calendar
  )
    return null;
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(rawDate);
  let start: string | null = null;
  if (dateOnly || /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2})?$/.test(rawDate))
    start = localInstant(rawDate, timezone);
  else if (
    /^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(rawDate) &&
    Number.isFinite(Date.parse(rawDate))
  )
    start = new Date(rawDate).toISOString();
  if (!start) return null;
  const endRaw = str(e.endDate);
  const end =
    endRaw && Number.isFinite(Date.parse(endRaw)) && /(?:Z|[+-]\d{2}:\d{2})$/.test(endRaw)
      ? new Date(endRaw).toISOString()
      : null;
  if (end && Date.parse(end) < Date.parse(start)) return null;
  const startsOn = rawDate.slice(0, 10);
  const visibleUntil = dateOnly ? localInstant(nextDay(startsOn), timezone) : end || start;
  if (
    !visibleUntil ||
    Date.parse(visibleUntil) < now.getTime() ||
    Date.parse(start) > now.getTime() + 730 * 86400000
  )
    return null;
  let canonical = urlOf(e.url, pageUrl) || pageUrl;
  const externalTicket = !sameOrigin(canonical, source.url) ? canonical : null;
  if (externalTicket) canonical = pageUrl;
  const state = str(e.eventStatus).toLowerCase();
  const status = state.includes("cancel")
    ? "cancelled"
    : state.includes("postpon") || state.includes("reschedul")
      ? "postponed"
      : "scheduled";
  const offers = obj(Array.isArray(e.offers) ? e.offers[0] : e.offers);
  return {
    timezone,
    performers: [e.performer]
      .flat()
      .map((p) => str(typeof p === "object" ? obj(p).name : p))
      .filter((name) => !!name && name.length <= 180)
      .slice(0, 3),
    imageLicense: str(obj(Array.isArray(e.image) ? e.image[0] : e.image).license) || null,
    imageCredit:
      str(obj(obj(Array.isArray(e.image) ? e.image[0] : e.image).creator).name) ||
      str(obj(Array.isArray(e.image) ? e.image[0] : e.image).creditText) ||
      null,
    title,
    sourceUrl: canonical,
    startsAt: start,
    endsAt: end,
    startsOn,
    datePrecision: dateOnly ? "date" : "datetime",
    visibleUntil,
    country,
    city,
    venue,
    image: imageOf(e.image, pageUrl),
    ticketUrl: urlOf(offers.url, pageUrl) || externalTicket,
    category: types.includes("MusicEvent")
      ? "concierto"
      : types.includes("TheaterEvent")
        ? "teatro"
        : types.includes("Festival")
          ? "festival"
          : "evento",
    status,
  };
}
export function jsonLdFacts(html: string): unknown[] {
  const out: unknown[] = [];
  function walk(v: unknown, depth = 0) {
    if (depth > 12 || out.length >= 500) return;
    if (Array.isArray(v)) {
      for (const x of v.slice(0, 500)) walk(x, depth + 1);
      return;
    }
    const e = obj(v);
    if (e["@type"]) out.push(e);
    for (const key of ["@graph", "itemListElement", "item", "subEvent", "mainEntity"])
      if (e[key]) walk(e[key], depth + 1);
  }
  for (const m of html.matchAll(
    /<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  ))
    try {
      walk(JSON.parse(m[1]));
    } catch {
      /* other scripts are never evaluated */
    }
  return out;
}
export function rssFacts(xml: string, source: AgendaSource): { facts: unknown[]; links: string[] } {
  const parsed = parseFeed(xml);
  const blocks = [...xml.matchAll(/<(?:item|entry)\b[^>]*>([\s\S]*?)<\/(?:item|entry)>/gi)];
  const facts: unknown[] = [];
  const links: string[] = [];
  for (let i = 0; i < Math.min(parsed.items.length, 100); i++) {
    const item = parsed.items[i];
    if (!item.link) continue;
    let link: string;
    try {
      link = publicUrl(item.link, source.url).href;
    } catch {
      continue;
    }
    const officialLink = sameOrigin(link, source.url);
    if (officialLink) links.push(link);
    const block = blocks[i]?.[1] || "";
    const explicit = block
      .match(
        /<(?:ev:startdate|event:startdate|event:startDate|schema:startDate|startDate|dtstart)\b[^>]*>([^<]+)<\//i,
      )?.[1]
      ?.trim();
    // pubDate/updated are publication timestamps, NEVER event timestamps.
    const date = explicit;

    if (!date) continue;
    const media =
      item.enclosure?.url ||
      str(obj(obj(item["media:content"]).$).url) ||
      str(obj(obj(item["media:thumbnail"]).$).url);
    facts.push({
      "@type": "Event",
      name: item.title,
      url: officialLink ? link : source.url,
      offers: officialLink ? undefined : { url: link },
      startDate: date,
      eventStatus: /(?:^|\s[-–—]\s)(?:cancelled|canceled|cancelad[oa])\s*$/i.test(item.title || "")
        ? "https://schema.org/EventCancelled"
        : /(?:^|\s[-–—]\s)(?:postponed|pospuest[oa])\s*$/i.test(item.title || "")
          ? "https://schema.org/EventPostponed"
          : undefined,
      image: media,
      location: {
        name: source.venue,
        address: { addressLocality: source.city, addressCountry: source.country },
      },
    });
  }
  return { facts, links };
}
export function discoverLinks(html: string, base: string): { feeds: string[]; details: string[] } {
  // Some official sites use root-relative document bases with relative listing links.
  // Honor only same-site HTTPS bases; an injected foreign <base> cannot change source authority.
  const baseTag = html.match(/<base\b[^>]*href\s*=\s*(["'])(.*?)\1/i)?.[2];
  if (baseTag) {
    try {
      const resolved = publicUrl(baseTag.replace(/&amp;/g, "&"), base).href;
      if (sameOrigin(resolved, base)) base = resolved;
    } catch {
      /* Keep the original document URL. */
    }
  }
  const feeds: string[] = [],
    details: string[] = [];
  for (const m of html.matchAll(/<(link|a)\b([^>]+)>/gi)) {
    const attrs = Object.fromEntries(
      [...m[2].matchAll(/([\w-]+)\s*=\s*(["'])(.*?)\2/g)].map((a) => [
        a[1].toLowerCase(),
        a[3].replace(/&amp;/g, "&"),
      ]),
    );
    if (!attrs.href) continue;
    let url: string;
    try {
      url = publicUrl(attrs.href, base).href;
    } catch {
      continue;
    }
    if (!sameOrigin(url, base) || url === base) continue;
    if (
      /(?:rss|atom|calendar|ical)/i.test(attrs.type || "") ||
      /\.(?:rss|ics)(?:\?|$)/i.test(url) ||
      /\/(?:rss|feed|ical)(?:[/?]|$)/i.test(url)
    )
      feeds.push(url);
    else if (
      m[1].toLowerCase() === "a" &&
      /(?:event|evento|cartelera|espectaculo|programacion|programacao|programme|programming|whats-on|calendar|show|concert|agenda|calendario)/i.test(
        new URL(url).pathname,
      ) &&
      !/(login|admin|privacy|politic|contact)/i.test(url)
    )
      details.push(url);
  }
  return { feeds: [...new Set(feeds)].slice(0, 8), details: [...new Set(details)].slice(0, 200) };
}

export function icalFacts(text: string, source: AgendaSource): unknown[] {
  const unfolded = text.replace(/\r?\n[ \t]/g, "");
  const facts: unknown[] = [];
  for (const event of unfolded.matchAll(/BEGIN:VEVENT\r?\n([\s\S]*?)\r?\nEND:VEVENT/g)) {
    const fields = new Map<string, { value: string; params: string }>();
    for (const line of event[1].split(/\r?\n/)) {
      const m = line.match(/^([A-Z-]+)(;[^:]*)?:(.*)$/);
      if (m)
        fields.set(m[1], {
          value: m[3].replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1"),
          params: m[2] || "",
        });
    }
    if (fields.has("RRULE") || fields.has("RDATE") || fields.has("EXDATE")) continue;
    const start = fields.get("DTSTART");
    if (!start) continue;
    let date = start.value.replace(/^(\d{4})(\d{2})(\d{2})$/, "$1-$2-$3");
    date = date.replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/, "$1-$2-$3T$4:$5:$6$7");
    const timezone = start.params.match(/TZID=([^;]+)/)?.[1];
    if (timezone && !date.endsWith("Z") && date.includes("T"))
      date = localInstant(date, timezone) || "";
    if (!date) continue;
    const loc = fields.get("LOCATION")?.value;
    if (loc && source.venue && !norm(loc).includes(norm(source.venue))) continue;
    facts.push({
      "@type": "Event",
      name: fields.get("SUMMARY")?.value,
      startDate: date,
      url: fields.get("URL")?.value || source.url,
      image: fields.get("IMAGE")?.value || fields.get("ATTACH")?.value,
      eventStatus:
        fields.get("STATUS")?.value === "CANCELLED"
          ? "https://schema.org/EventCancelled"
          : undefined,
      location: {
        name: source.venue,
        address: { addressLocality: source.city, addressCountry: source.country },
      },
    });
  }
  return facts;
}
