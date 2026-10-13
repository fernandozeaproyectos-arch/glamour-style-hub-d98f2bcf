import type { DraftArticle } from "../types";
import { eventDraftsFromHtml } from "./events";
import { publicHttpsUrl } from "../policy";
import { sourceFailure } from "./transport.server";

const DETAIL_HOSTS = new Set([
  "www.ticketmaster.com",
  "www.ticketmaster.com.mx",
  "www.ticketmaster.cl",
  "www.ticketmaster.com.br",
  "www.ticketmaster.com.ar",
  "www.ticketmaster.co",
]);
interface TicketmasterEvent {
  name?: string;
  url?: string;
  classifications?: Array<{ segment?: { id?: string; name?: string } }>;
  dates?: {
    start?: { dateTime?: string; localDate?: string; dateTBD?: boolean; dateTBA?: boolean };
    status?: { code?: string };
  };
  _embedded?: {
    venues?: Array<{
      name?: string;
      city?: { name?: string };
      country?: { name?: string; countryCode?: string };
    }>;
  };
}

/** Normalize only fields supplied by the official ticket seller's API. */
export function ticketmasterDrafts(data: unknown, now = new Date()): DraftArticle[] {
  const events = (data as { _embedded?: { events?: unknown[] } } | null)?._embedded?.events;
  if (!Array.isArray(events)) return [];
  return events.slice(0, 20).flatMap((raw) => {
    if (!raw || typeof raw !== "object") return [];
    const event = raw as TicketmasterEvent;
    if (
      !Array.isArray(event.classifications) ||
      !event.classifications.some(
        (entry) => entry?.segment?.id === "KZFzniwnSyZfZ7v7nJ" || entry?.segment?.name === "Music",
      )
    )
      return [];
    const url = event.url;
    if (typeof url !== "string" || !publicHttpsUrl(url) || !DETAIL_HOSTS.has(new URL(url).hostname))
      return [];
    const venue = event._embedded?.venues?.[0];
    const start = event.dates?.start;
    if (!venue || !start || start.dateTBD || start.dateTBA) return [];
    const status = event.dates?.status?.code;
    const mappedStatus: Record<string, string> = {
      onsale: "EventScheduled",
      offsale: "EventScheduled",
      cancelled: "EventCancelled",
      postponed: "EventPostponed",
      rescheduled: "EventRescheduled",
    };
    if (typeof status !== "string" || !mappedStatus[status]) return [];
    // A local date without a UTC dateTime supplies the day only, never a timezone.
    const normalized = {
      "@type": "MusicEvent",
      name: event.name,
      startDate: start.dateTime ?? start.localDate,
      eventStatus: `https://schema.org/${mappedStatus[status]}`,
      location: {
        name: venue.name,
        address: {
          addressLocality: venue.city?.name,
          addressCountry: venue.country?.countryCode ?? venue.country?.name,
        },
      },
      url,
    };
    return eventDraftsFromHtml(
      `<script type="application/ld+json">${JSON.stringify(normalized).replace(/</g, "\\u003c")}</script>`,
      url,
      {
        name: "Ticketmaster",
        rss: `${new URL(url).origin}/`,
        type: "official",
        category: "celebridades",
      },
      now,
    );
  });
}

export async function collectTicketmasterDrafts(
  report: (issue: string) => void,
  request: typeof fetch = fetch,
  apiKey = process.env.TICKETMASTER_API_KEY,
): Promise<DraftArticle[]> {
  if (!apiKey) {
    report("official API pending: configure TICKETMASTER_API_KEY for Mexico/US concerts");
    return [];
  }
  const drafts: DraftArticle[] = [];
  for (const country of ["MX", "US"]) {
    const url = new URL("https://app.ticketmaster.com/discovery/v2/events.json");
    url.search = new URLSearchParams({
      apikey: apiKey,
      countryCode: country,
      classificationName: "music",
      size: "20",
      sort: "date,asc",
      startDateTime: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
    }).toString();
    try {
      const response = await request(url, {
        redirect: "error",
        signal: AbortSignal.timeout(10000),
        headers: { Accept: "application/json" },
      });
      if (!response.ok) {
        report(`official API HTTP ${response.status}: Ticketmaster ${country}`);
        continue;
      }
      const raw = await response.text();
      if (raw.length > 2_000_000) {
        report(`official API response too large: Ticketmaster ${country}`);
        continue;
      }
      const candidates = ticketmasterDrafts(JSON.parse(raw));
      if (!candidates.length)
        report(`official API no complete upcoming music events: Ticketmaster ${country}`);
      drafts.push(...candidates);
    } catch (error) {
      // Error messages may include the API URL/key: report only safe categories.
      report(`official API failure ${sourceFailure(error)}: Ticketmaster ${country}`);
    }
  }
  return drafts;
}
