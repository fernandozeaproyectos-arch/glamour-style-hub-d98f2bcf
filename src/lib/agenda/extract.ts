import { countryCode } from "./geography";
import { normalizeIdentity, occurrenceSchema, bundleSchema } from "./policy";
import { allowedTicketLink } from "./ticket-policy";
import { publicHttpsUrl } from "../editorial/policy";
import type { City, Venue, EventStatus } from "./types";
import type { AgendaInput } from "./policy";

type Node = Record<string, unknown>;
const obj = (v: unknown): Node =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Node) : {};
const text = (v: unknown) =>
  typeof v === "string"
    ? v
        .replace(/<[^>]*>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
    : "";
const list = (v: unknown) => (Array.isArray(v) ? v : v ? [v] : []);
export function jsonLdNodes(html: string): Node[] {
  const result: Node[] = [];
  const walk = (v: unknown, parentSeries?: string) => {
    for (const n of list(v)) {
      const a = obj(n);
      if (!Object.keys(a).length) continue;
      result.push({ ...a, __agendaSeries: parentSeries });
      if (a["@graph"]) walk(a["@graph"]);
      if (a.subEvent) walk(a.subEvent, text(a.name));
    }
  };
  for (const m of html.matchAll(
    /<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  )) {
    try {
      walk(JSON.parse(m[1]));
    } catch {
      /* Invalid data is not evidence. */
    }
  }
  return result.slice(0, 500);
}
const statusMap: Record<string, EventStatus> = {
  EventScheduled: "confirmed",
  EventCancelled: "cancelled",
  EventPostponed: "postponed",
  EventRescheduled: "rescheduled",
};
import { htmlAdapterNodes } from "./html-adapters";
import { officialPageDrafts } from "../editorial/sources/official-page-adapters";

export function extractAgendaEvents(
  html: string,
  sourceUrl: string,
  venues: Venue[],
  cities: City[],
  defaultCity: string | null,
  now = new Date(),
): { items: Array<AgendaInput & { status_explicit: boolean }>; issues: string[] } {
  const items: Array<AgendaInput & { status_explicit: boolean }> = [];
  const issues: string[] = [];
  const nodes = jsonLdNodes(html);
  if (!nodes.some((n) => list(n["@type"]).some((t) => String(t).includes("Event"))))
    nodes.push(...htmlAdapterNodes(html, sourceUrl));
  if (!nodes.some((n) => list(n["@type"]).some((t) => String(t).includes("Event")))) {
    const drafts = officialPageDrafts(
      html,
      sourceUrl,
      {
        name: "Cartelera oficial",
        rss: new URL(sourceUrl).origin + "/",
        category: "celebridades",
        type: "official",
      },
      now,
    );
    for (const draft of drafts) {
      const facts = draft.eventFacts;
      if (facts)
        nodes.push({
          "@type": "MusicEvent",
          name: facts.name,
          startDate: facts.date,
          url: sourceUrl,
          location: { name: facts.venue, address: { addressLocality: facts.city } },
        });
    }
  }
  for (const n of nodes) {
    const kinds = list(n["@type"]).map(text);
    if (
      !kinds.some((k) =>
        [
          "Event",
          "MusicEvent",
          "Festival",
          "TheaterEvent",
          "DanceEvent",
          "ComedyEvent",
          "ChildrensEvent",
        ].includes(k),
      )
    )
      continue;
    const name = text(n.name);
    const rawDate = text(n.startDate).replace(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})/, "$1T$2");
    const location = obj(n.location);
    const address = obj(location.address);
    if (!name || !/^\d{4}-\d{2}-\d{2}(?:$|T)/.test(rawDate)) {
      issues.push("missing-name-or-date");
      continue;
    }
    const venueName = normalizeIdentity(text(location.name));
    const cityName = normalizeIdentity(text(address.addressLocality));
    const countryText = text(address.addressCountry) || text(obj(address.addressCountry).name);
    const country = countryText ? countryCode(countryText) : null;
    if (countryText && !country) {
      issues.push("unknown-country");
      continue;
    }
    const matches = venues.filter(
      (v) =>
        v.is_verified &&
        (!country || cities.find((c) => c.id === v.city_id)?.country_code === country) &&
        [v.name, ...v.aliases].some((a) => normalizeIdentity(a) === venueName) &&
        (!defaultCity || v.city_id === defaultCity) &&
        (!cityName ||
          [
            cities.find((c) => c.id === v.city_id)?.name ?? "",
            ...(cities.find((c) => c.id === v.city_id)?.aliases ?? []),
          ].some((n) => normalizeIdentity(n) === cityName)),
    );
    if (matches.length !== 1) {
      issues.push("venue-unverified-or-ambiguous");
      continue;
    }
    const venue = matches[0];
    const city = cities.find((c) => c.id === venue.city_id)!;
    const hasOffset = /T.*(?:Z|[+-]\d{2}:\d{2})$/.test(rawDate);
    const instant = hasOffset && Number.isFinite(Date.parse(rawDate)) ? new Date(rawDate) : null;
    const parts = instant
      ? new Intl.DateTimeFormat("en-CA", {
          timeZone: city.time_zone,
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
          hourCycle: "h23",
        }).formatToParts(instant)
      : [];
    const part = (k: string) => parts.find((x) => x.type === k)?.value;
    const localDate = instant
      ? `${part("year")}-${part("month")}-${part("day")}`
      : rawDate.slice(0, 10);
    const localTime = instant
      ? `${part("hour")}:${part("minute")}`
      : (/T(\d{2}:\d{2})/.exec(rawDate)?.[1] ?? null);
    const rawEnd = text(n.endDate);
    const endInstant =
      /T.*(?:Z|[+-]\d{2}:\d{2})$/.test(rawEnd) && Number.isFinite(Date.parse(rawEnd))
        ? new Date(rawEnd)
        : null;
    const endDate = endInstant
      ? new Intl.DateTimeFormat("en-CA", {
          timeZone: city.time_zone,
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(endInstant)
      : /^\d{4}-\d{2}-\d{2}/.test(rawEnd)
        ? rawEnd.slice(0, 10)
        : null;
    const rawStatus = text(n.eventStatus).replaceAll("#", "/").split("/").at(-1) ?? "";
    if (rawStatus && !statusMap[rawStatus]) {
      issues.push("unsupported-status");
      continue;
    }
    const status = statusMap[rawStatus] ?? "confirmed";
    const performers = list(n.performer)
      .map((p) => text(obj(p).name) || text(p))
      .filter(Boolean);
    const rawOffers = list(n.offers).map(obj);
    const offers = rawOffers.filter((o) => allowedTicketLink(text(o.url), sourceUrl));
    const first = offers[0];
    const currency = text(first?.priceCurrency);
    const num = (v: unknown) =>
      typeof v === "number" && Number.isFinite(v)
        ? v
        : typeof v === "string" && /^\d+(?:\.\d+)?$/.test(v)
          ? Number(v)
          : null;
    const lows = offers.map((o) => num(o.lowPrice ?? o.price));
    const highs = offers.map((o) => num(o.highPrice ?? o.price));
    const complete =
      offers.length > 0 &&
      lows.every((v) => v !== null) &&
      highs.every((v) => v !== null) &&
      /^[A-Z]{3}$/.test(currency) &&
      offers.every((o) => text(o.priceCurrency) === currency);
    const availability = text(first?.availability).replaceAll("#", "/").split("/").at(-1);
    const sales =
      availability === "InStock"
        ? "available"
        : availability === "SoldOut"
          ? "sold_out"
          : availability === "PreOrder"
            ? "upcoming"
            : "unknown";
    const url = publicHttpsUrl(text(n.url)) ? text(n.url) : sourceUrl;
    const idUrl = publicHttpsUrl(text(n["@id"])) ? text(n["@id"]) : url;
    // The official URL + venue binds updates; never use price/status as identity.
    const identity = `${idUrl.split("#")[0]}|${venue.id}|${normalizeIdentity(name)}`;
    const category = kinds.includes("Festival")
      ? "festival"
      : kinds.includes("TheaterEvent")
        ? "theater"
        : kinds.includes("DanceEvent")
          ? "dance"
          : kinds.includes("ComedyEvent")
            ? "comedy"
            : kinds.includes("ChildrensEvent")
              ? "family"
              : kinds.includes("MusicEvent")
                ? "concert"
                : "special";
    const occurrence = occurrenceSchema.safeParse({
      source_key: text(n["@id"]) || `${normalizeIdentity(name)}|${localDate}`,
      local_date: localDate,
      local_time: localTime,
      time_zone: city.time_zone,
      start_at: instant?.toISOString() ?? null,
      end_at: instant && endInstant ? endInstant.toISOString() : null,
      status,
      artists: performers,
      price_min: complete ? Math.min(...(lows as number[])) : null,
      price_max: complete ? Math.max(...(highs as number[])) : null,
      currency: complete ? currency : null,
      fees_included: null,
      ticket_url: first ? text(first.url) : null,
      seller: null,
      sales_status: sales,
      source_url: sourceUrl,
      verified_at: now.toISOString(),
    });
    if (!occurrence.success) {
      issues.push("invalid-date-price-or-zone");
      continue;
    }
    const description = `${name} en ${venue.name}, ${city.name}. Consulta las fechas y funciones verificadas, así como los enlaces oficiales disponibles para este espectáculo. La información de programación procede de la fuente oficial indicada en esta ficha.`;
    items.push({
      status_explicit: !!rawStatus,
      event: {
        slug: "pending",
        identity_key: identity,
        source_id: null,
        venue_id: venue.id,
        name,
        artists: performers,
        genres: list(n.genre).map(text).filter(Boolean),
        category,
        description,
        series_name: text(n.__agendaSeries) || (kinds.includes("Festival") ? name : null),
        season_start: endDate ? localDate : null,
        season_end: endDate,
        status,
        is_published: true,
        source_url: sourceUrl,
        verified_at: now.toISOString(),
        image_url: null,
        image_alt: null,
        image_credit: null,
        image_license: null,
        image_license_url: null,
        image_source_url: null,
        image_permission: null,
        related_article_ids: [],
      },
      occurrences: [occurrence.data],
    });
  }
  const validated = items.flatMap((input) => {
    const parsed = bundleSchema.safeParse(input);
    if (!parsed.success) {
      issues.push("invalid-event-or-season");
      return [];
    }
    return [{ ...parsed.data, status_explicit: input.status_explicit }];
  });
  return { items: validated, issues };
}
