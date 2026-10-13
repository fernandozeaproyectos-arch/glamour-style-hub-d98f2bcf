import { eventDraftsFromHtml } from "./events";
import { sameSourceOrigin } from "../policy";
import type { RegisteredSource } from "./official-sources";
import type { DraftArticle } from "../types";
interface OcesaEvent {
  name?: string;
  eventDate?: string;
  isDeleted?: boolean;
  url?: string;
  mainEventInformation?: string;
  venue?: { name?: string; city?: string; country?: string };
}

function draftsFromFacts(facts: unknown[], url: string, source: RegisteredSource, now: Date) {
  return eventDraftsFromHtml(
    `<script type="application/ld+json">${JSON.stringify(facts).replace(/</g, "\\u003c")}</script>`,
    url,
    source,
    now,
  );
}

function attributes(tag: string): Record<string, string> {
  return Object.fromEntries(
    [...tag.matchAll(/([\w-]+)\s*=\s*(["'])(.*?)\2/g)].map((m) => [m[1].toLowerCase(), m[3]]),
  );
}
function label(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

/** Verified Auditorio detail header: day only, since its time fields disagree. */
function auditorioFacts(html: string): unknown[] {
  let venueConfirmed = false;
  for (const match of html.matchAll(
    /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  )) {
    try {
      const data = JSON.parse(match[1]);
      if (
        data["@type"] === "Organization" &&
        data.name === "Auditorio Nacional" &&
        data.address?.addressRegion === "CDMX" &&
        data.address?.addressCountry === "MX"
      )
        venueConfirmed = true;
    } catch {
      /* unverified venue must not supply location */
    }
  }
  if (!venueConfirmed) return [];
  const start = html.search(/<div\b[^>]*class=["'][^"']*\bheader-titulo\b/i);
  if (start < 0) return [];
  const end = html.indexOf("</section>", start);
  if (end < 0) return [];
  const header = html.slice(start, end);
  const title = [...header.matchAll(/<h1\b([^>]*)>([\s\S]*?)<\/h1>/gi)].find(
    (m) => attributes(m[1]).itemprop === "name",
  );
  if (
    !title ||
    !/itemprop=["']location["']/.test(header) ||
    !/<p\b[^>]*itemprop=["']name["'][^>]*>\s*Auditorio Nacional\s*<\/p>/i.test(header)
  )
    return [];
  const dates = [...header.matchAll(/<li\b([^>]*)>/gi)]
    .map((m) => attributes(m[1]))
    .filter((a) => a.itemprop === "startDate" && /^\d{4}-\d{2}-\d{2}[ T]/.test(a.content ?? ""))
    .map((a) => a.content.slice(0, 10));
  return [...new Set(dates)].map((date) => ({
    "@type": "Event",
    name: label(title[2]),
    startDate: date,
    location: {
      name: "Auditorio Nacional",
      address: { addressLocality: "Ciudad de México", addressCountry: "MX" },
    },
  }));
}

/** Read an embedded JSON array without executing source scripts or expressions. */
function jsonArray(text: string, start: number): unknown[] | undefined {
  let depth = 0,
    quoted = false,
    escaped = false;
  for (let i = start; i < text.length && i - start < 1_000_000; i++) {
    const char = text[i];
    if (quoted) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') quoted = false;
      continue;
    }
    if (char === '"') quoted = true;
    else if (char === "[") depth++;
    else if (char === "]" && --depth === 0) {
      try {
        const result = JSON.parse(text.slice(start, i + 1));
        return Array.isArray(result) ? result : undefined;
      } catch {
        return undefined;
      }
    }
  }
}

function ocesaFacts(html: string, url: string): unknown[] {
  const chunks: string[] = [];
  for (const match of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
    const call = match[1].match(/^\s*self\.__next_f\.push\((\[[\s\S]*\])\)\s*;?\s*$/);
    if (!call) continue;
    try {
      const data = JSON.parse(call[1]);
      if (data[0] === 1 && typeof data[1] === "string") chunks.push(data[1]);
    } catch {
      /* unsupported application data is never executed */
    }
  }
  const text = chunks.join("");
  const events: unknown[] = [];
  for (const match of text.matchAll(/"events"\s*:\s*\[/g)) {
    if (match.index! > 0 && text[match.index! - 1] === "\\") continue;
    for (const raw of (jsonArray(text, match.index! + match[0].lastIndexOf("[")) ?? []).slice(
      0,
      30,
    )) {
      if (!raw || typeof raw !== "object") continue;
      const event = raw as OcesaEvent;
      if (
        event.isDeleted !== false ||
        typeof event.eventDate !== "string" ||
        !/^\d{4}-\d{2}-\d{2}T/.test(event.eventDate) ||
        !event.venue
      )
        continue;
      if (typeof event.url !== "string") continue;
      let eventUrl: string;
      try {
        eventUrl = new URL(event.url, url).href;
      } catch {
        continue;
      }
      if (!sameSourceOrigin(eventUrl, url)) continue;
      const update = /cancelad[oa]|pospuest[oa]|reprogramad[oa]/i.test(
        `${event.name} ${event.mainEventInformation ?? ""}`,
      );
      events.push({
        "@type": "Event",
        name: event.name,
        startDate: event.eventDate.slice(0, 10),
        ...(update ? { eventStatus: "https://schema.org/EventRescheduled" } : {}),
        url: eventUrl,
        location: {
          name: event.venue.name,
          address: {
            addressLocality:
              event.venue.city === "Mexico City" ? "Ciudad de México" : event.venue.city,
            addressCountry: event.venue.country === "Mexico" ? "MX" : event.venue.country,
          },
        },
      });
    }
  }
  return events;
}

export function officialPageDrafts(
  html: string,
  url: string,
  source: RegisteredSource,
  now = new Date(),
): DraftArticle[] {
  if (source.type !== "official" || !sameSourceOrigin(url, source.rss)) return [];
  const host = new URL(url).hostname;
  if (
    host === "www.auditorio.com.mx" &&
    /^\/cartelera\/\d{4}\/[^/]+\/[^/]+\.html$/.test(new URL(url).pathname)
  )
    return draftsFromFacts(auditorioFacts(html), url, source, now);
  if (host === "www.ocesa.com.mx") return draftsFromFacts(ocesaFacts(html, url), url, source, now);
  return [];
}
