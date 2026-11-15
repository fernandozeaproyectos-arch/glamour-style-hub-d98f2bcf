import {
  candidateFromFacts,
  discoverLinks,
  icalFacts,
  jsonLdFacts,
  rssFacts,
  type EventCandidate,
} from "./parse";
import { officialFacts } from "./official-adapters";
import {
  boundedText,
  fetchPublic,
  robotsAllows,
  sameOrigin,
  sourceRobots,
} from "./transport.server";
import type { AgendaSource } from "./catalog";
import { norm } from "./catalog";
export interface SourceCollection {
  candidates: EventCandidate[];
  discovered: string[];
  checked: number;
  issues: string[];
  cursor: number;
  pendingUrls: string[];
  recoveredFrom?: { status: number; url: string };
}
export async function collectAgendaSource(
  source: AgendaSource,
  deadline = Date.now() + 60000,
): Promise<SourceCollection> {
  const result: SourceCollection = {
    candidates: [],
    discovered: [],
    checked: 0,
    issues: [],
    cursor: source.cursor,
    pendingUrls: [],
  };
  const robots = await sourceRobots(source.url);
  const seen = new Set<string>();
  async function read(url: string): Promise<void> {
    if (Date.now() >= deadline || seen.has(url)) return;
    seen.add(url);
    const path = new URL(url).pathname + new URL(url).search;
    if (!robotsAllows(robots, path)) {
      result.issues.push(`robots-disallowed: ${path}`);
      return;
    }
    const response = await fetchPublic(url, source.url);
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(`source-http-${response.status}`);
    }
    // A canonical redirect may change a directory listing into a root document.
    // Relative event URLs must resolve against the actual response, not the retired path.
    const effectiveUrl = response.url || url;
    if (!sameOrigin(effectiveUrl, source.url)) throw new Error("cross-origin-redirect");
    const effective = new URL(effectiveUrl);
    if (!robotsAllows(robots, effective.pathname + effective.search)) {
      await response.body?.cancel();
      result.issues.push(`robots-disallowed: ${effective.pathname}`);
      return;
    }
    seen.add(effectiveUrl);
    const type = response.headers.get("content-type") || "";
    const isFeed =
      source.format === "rss" ||
      /\/(?:rss|feed)(?:[./?]|$)/i.test(effectiveUrl) ||
      /(?:rss|atom|calendar)/i.test(type);
    const text = await boundedText(response, isFeed ? 8_000_000 : 2_000_000);
    result.checked++;
    let facts: unknown[] = [];
    if (/BEGIN:VCALENDAR/.test(text.slice(0, 500)) || type.includes("text/calendar"))
      facts = icalFacts(text, { ...source, url: effectiveUrl });
    else if (/<(?:rss|feed|rdf:RDF)\b/i.test(text.slice(0, 2000))) {
      const parsed = rssFacts(text, { ...source, url: effectiveUrl });
      facts = parsed.facts;
      result.discovered.push(...parsed.links);
    } else if (/html/i.test(type) || /<html\b/i.test(text.slice(0, 2000))) {
      facts = [...jsonLdFacts(text), ...officialFacts(text, effectiveUrl)];
      const links = discoverLinks(text, effectiveUrl);
      result.discovered.push(...links.feeds, ...links.details);
      // A detail image is accepted only when its visible H1 identifies this event.
      const heading = text
        .match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]
        ?.replace(/<[^>]+>/g, " ")
        .trim();
      const image =
        text.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
        text.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i)?.[1];
      for (const fact of facts) {
        const f = fact as Record<string, unknown>;
        if (
          !f.image &&
          image &&
          heading &&
          typeof f.name === "string" &&
          norm(heading) === norm(f.name)
        )
          f.image = image;
      }
    } else throw new Error("source-not-rss-calendar-or-html");
    for (const f of facts) {
      const event = candidateFromFacts(f, source, effectiveUrl);
      if (event) result.candidates.push(event);
    }
  }
  try {
    await read(source.url);
  } catch (e) {
    const status = e instanceof Error ? e.message.match(/^source-http-(404|410)$/)?.[1] : null;
    if (!status || Date.now() >= deadline) throw e;
    const home = new URL("/", source.url).href;
    // A retired event/listing path is not an access restriction. Consult the same
    // official site's homepage for its current RSS/calendar, using the same robots rules.
    // Never use this fallback for authentication, robots, 403, 429 or server failures.
    if (home === source.url) throw e;
    await read(home);
    if (!result.checked) throw new Error(result.issues[0] || "source-homepage-unavailable");
    result.recoveredFrom = { status: Number(status), url: source.url };
  }
  // Bound each pass; persistent cursor walks the remainder on later cycles.
  const discovered = [
    ...new Set([
      ...result.discovered,
      ...(Array.isArray(source.pending_urls) ? source.pending_urls : []),
    ]),
  ]
    .filter((u) => sameOrigin(u, source.url) && u !== source.url)
    .slice(0, 400);
  const start = discovered.length ? source.cursor % discovered.length : 0;
  const ordered = [...discovered.slice(start), ...discovered.slice(0, start)].slice(0, 3);
  for (const detail of ordered) {
    try {
      await read(detail);
    } catch (e) {
      result.issues.push(e instanceof Error ? e.message : "detail-error");
    }
  }
  result.cursor = discovered.length ? (start + ordered.length) % discovered.length : 0;
  // Preserve links found inside calendar/RSS pages, rather than forgetting them each cycle.
  result.pendingUrls = [...new Set([...result.discovered, ...discovered])]
    .filter((u) => sameOrigin(u, source.url) && u !== source.url)
    .slice(0, 400);
  result.discovered = result.pendingUrls;
  // Details can expose the same structured event as the RSS listing.
  const preciseDays = new Set(
    result.candidates
      .filter((e) => e.datePrecision === "datetime")
      .map((e) => [e.sourceUrl, norm(e.title), norm(e.venue), norm(e.city), e.startsOn].join("|")),
  );
  result.candidates = result.candidates.filter(
    (e) =>
      e.datePrecision !== "date" ||
      !preciseDays.has(
        [e.sourceUrl, norm(e.title), norm(e.venue), norm(e.city), e.startsOn].join("|"),
      ),
  );
  result.candidates = [
    ...new Map(
      result.candidates.map((e) => [[norm(e.title), norm(e.venue), e.startsAt].join("|"), e]),
    ).values(),
  ];
  return result;
}
