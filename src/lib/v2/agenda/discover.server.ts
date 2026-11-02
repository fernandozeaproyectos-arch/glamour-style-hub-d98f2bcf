import type { AgendaDb, DiscoveryVenue } from "./db.server";
import { norm } from "./catalog";
import { metroCity } from "./location";
import { verifiedIdentity } from "./photos.server";
import { boundedText, fetchPublic, publicUrl } from "./transport.server";
import knownWebsites from "./venue-websites.json";

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {};
const str = (v: unknown) => (typeof v === "string" ? v : "");
let nextMetadataRequest = 0;
let metadataBlockedUntil = 0;
function claims(entity: Obj, property: string): unknown[] {
  const rows = obj(entity.claims)[property];
  return Array.isArray(rows)
    ? rows
        .filter((r) => obj(r).rank !== "deprecated")
        .map((r) => obj(obj(obj(r).mainsnak).datavalue).value)
    : [];
}
function ids(entity: Obj, property: string): string[] {
  return claims(entity, property)
    .map((v) => str(obj(v).id))
    .filter(Boolean);
}
function labels(entity: Obj): string[] {
  return [
    ...Object.values(obj(entity.labels)).map((v) => str(obj(v).value)),
    ...Object.values(obj(entity.aliases)).flatMap((v) =>
      Array.isArray(v) ? v.map((x) => str(obj(x).value)) : [],
    ),
  ].filter(Boolean);
}
function cleanedName(name: string): string {
  return name.replace(/\s*\([^)]*\)/g, "").trim();
}
async function json(params: Record<string, string>, deadline: number): Promise<Obj> {
  if (Date.now() >= deadline) throw new Error("discovery-budget-exhausted");
  if (Date.now() < metadataBlockedUntil) throw new Error("discovery-provider-cooldown");
  const readyAt = Math.max(Date.now(), nextMetadataRequest);
  if (readyAt + 500 >= deadline) throw new Error("discovery-budget-exhausted");
  nextMetadataRequest = readyAt + 1250;
  if (readyAt > Date.now())
    await new Promise((resolve) => setTimeout(resolve, readyAt - Date.now()));
  const url =
    "https://www.wikidata.org/w/api.php?" + new URLSearchParams({ format: "json", ...params });
  const response = await fetchPublic(url, url, Math.min(8000, deadline - Date.now()));
  if (!response.ok) {
    if (response.status === 429) {
      const seconds = Number(response.headers.get("retry-after"));
      metadataBlockedUntil =
        Date.now() +
        (Number.isFinite(seconds) && seconds > 0 ? Math.max(60, seconds) : 3600) * 1000;
    }
    await response.body?.cancel();
    throw new Error(`discovery-http-${response.status}`);
  }
  const result = obj(JSON.parse(await boundedText(response, 1_500_000)));
  if (result.error) throw new Error("discovery-provider-error");
  return result;
}
export interface VenueWebsite {
  url: string;
  wikidataId: string;
  evidenceUrl: string;
  city: string;
}
/** Exact venue identity + country + administrative city evidence; never infer domains from names. */
export async function discoverVenueWebsite(
  venue: Pick<DiscoveryVenue, "name" | "country" | "city">,
  deadline = Date.now() + 25000,
  refresh = false,
): Promise<VenueWebsite | null> {
  const name = cleanedName(venue.name);
  const known = knownWebsites.find(
    (v) => v.country === venue.country && v.city === venue.city && v.name === venue.name,
  );
  if (known && !refresh)
    return {
      url: known.url,
      wikidataId: known.wikidataId,
      evidenceUrl: known.evidenceUrl,
      city:
        "verifiedCity" in known && typeof known.verifiedCity === "string"
          ? known.verifiedCity
          : venue.city,
    };
  const search = await json(
    {
      action: "wbsearchentities",
      search: name,
      language: "en",
      uselang: "es",
      type: "item",
      limit: "5",
    },
    deadline,
  );
  const searchIds = (Array.isArray(search.search) ? search.search : [])
    .map((v) => str(obj(v).id))
    .filter((v) => /^Q\d+$/.test(v));
  if (!searchIds.length) return null;
  const data = await json(
    {
      action: "wbgetentities",
      ids: searchIds.join("|"),
      props: "labels|aliases|claims",
      languages: "es|en|pt|fr",
    },
    deadline,
  );
  const matches = Object.values(obj(data.entities))
    .map(obj)
    .filter((e) => verifiedIdentity(e, name, "venue", venue.country));
  if (!matches.length) return null;
  // Resolve the venue's city/municipality up its administrative chain (at most three hops).
  const entities = new Map<string, Obj>();
  function locationLabel(entity: Obj, depth = 0, visited = new Set<string>()): string | null {
    if (depth > 3) return null;
    for (const id of [...ids(entity, "P131"), ...ids(entity, "P276"), ...ids(entity, "P159")]) {
      if (visited.has(id)) continue;
      visited.add(id);
      const parent = entities.get(id);
      if (!parent) continue;
      const matching = labels(parent).find(
        (label) =>
          norm(metroCity(venue.country, label)) === norm(metroCity(venue.country, venue.city)),
      );
      if (matching) {
        const primary =
          str(obj(obj(parent.labels).es).value) || str(obj(obj(parent.labels).en).value);
        return primary &&
          norm(metroCity(venue.country, primary)) === norm(metroCity(venue.country, venue.city))
          ? primary
          : matching;
      }
      const ancestor = locationLabel(parent, depth + 1, visited);
      if (ancestor) return ancestor;
    }
    return null;
  }
  let next = [
    ...new Set(matches.flatMap((e) => [...ids(e, "P131"), ...ids(e, "P276"), ...ids(e, "P159")])),
  ];
  for (let depth = 0; depth < 3 && next.length; depth++) {
    const loaded = await json(
      {
        action: "wbgetentities",
        ids: next.slice(0, 30).join("|"),
        props: "labels|aliases|claims",
        languages: "es|en|pt|fr",
      },
      deadline,
    );
    const batch = Object.entries(obj(loaded.entities)).map(
      ([id, value]) => [id, obj(value)] as const,
    );
    batch.forEach(([id, entity]) => entities.set(id, entity));
    if (matches.every((entity) => locationLabel(entity))) break;
    next = [...new Set(batch.flatMap(([, e]) => ids(e, "P131")))].filter((id) => !entities.has(id));
  }
  const websites: VenueWebsite[] = [];
  for (const entity of matches) {
    const actualCity = locationLabel(entity);
    if (!actualCity) continue;
    const id = str(entity.id);
    if (!/^Q\d+$/.test(id)) continue;
    for (const raw of claims(entity, "P856")) {
      try {
        // P856 is official-website metadata, not a public event or proof of current coverage.
        const url = publicUrl(str(raw).replace(/^http:\/\//i, "https://"));
        if (
          /^(?:www\.)?(?:facebook|instagram|twitter|x|youtube|wikidata|wikipedia)\./.test(
            url.hostname,
          )
        )
          continue;
        websites.push({
          url: url.href,
          wikidataId: id,
          evidenceUrl: `https://www.wikidata.org/wiki/${id}`,
          city: actualCity,
        });
      } catch {
        /* unsupported URLs remain unlinked */
      }
    }
  }
  // Ambiguous duplicate entities/sites require review, never a guessed first result.
  const unique = [...new Map(websites.map((v) => [v.url.replace(/\/$/, ""), v])).values()];
  return unique.length === 1 ? unique[0] : null;
}

export interface DiscoveryReport {
  installed: boolean;
  checked: number;
  linked: number;
  review: number;
  errors: string[];
  requeued?: number;
}
export function needsOfficialSourceRefresh(
  venue: { discovery_checked_at: string | null },
  source: { enabled: boolean; last_error: string | null; last_checked_at: string | null },
): boolean {
  if (!source.enabled || !source.last_error || !source.last_checked_at) return false;
  if (
    !/^(?:source-http-|robots-http-|robots-not-text|cross-origin-redirect|invalid-public-url|redirect-invalid-location|Invalid URL)/.test(
      source.last_error,
    )
  )
    return false;
  return (
    Date.parse(source.last_checked_at) >
    (venue.discovery_checked_at ? Date.parse(venue.discovery_checked_at) : 0)
  );
}
/** All supplied venues participate; leases and due-times rotate countries/cities without starvation. */
export async function discoverAgendaSources(
  db: AgendaDb,
  runId: string,
  deadline: number,
): Promise<DiscoveryReport> {
  const report: DiscoveryReport = { installed: true, checked: 0, linked: 0, review: 0, errors: [] };
  const known = await db
    .from("ge_agenda_sources")
    .select("id,country,city,venue,url,enabled,failures,last_error,last_checked_at");
  if (known.error) {
    report.errors.push(`discovery-source-read-${known.error.code}`);
    return report;
  }
  const linked = await db
    .from("ge_agenda_venues")
    .select("id,discovery_source_id,discovery_checked_at")
    .eq("discovery_state", "linked")
    .limit(1000);
  if (linked.error) {
    report.installed = false;
    report.errors.push(`discovery-install-${linked.error.code}`);
    return report;
  }
  report.requeued = 0;
  for (const venue of linked.data || []) {
    const source = known.data?.find((s) => s.id === venue.discovery_source_id);
    if (!source || !needsOfficialSourceRefresh(venue, source)) continue;
    const retry = await db
      .from("ge_agenda_venues")
      .update({ discovery_state: "pending", discovery_next_at: new Date().toISOString() })
      .eq("id", venue.id)
      .eq("discovery_state", "linked");
    if (retry.error) report.errors.push(`discovery-requeue-${retry.error.code}`);
    else report.requeued++;
  }
  const claim = await db.rpc("ge_claim_agenda_venues", { p_run_id: runId, p_limit: 12 });
  if (claim.error) {
    report.installed = false;
    report.errors.push(`discovery-install-${claim.error.code}`);
    return report;
  }
  let index = 0;
  let providerPaused = false;
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      while (index < (claim.data || []).length) {
        const venue = claim.data![index++];
        if (Date.now() >= deadline || providerPaused) {
          const release = await db
            .from("ge_agenda_venues")
            .update({ discovery_lease_id: null, discovery_lease_until: null })
            .eq("id", venue.id)
            .eq("discovery_lease_id", runId);
          if (release.error) report.errors.push(`discovery-release-${release.error.code}`);
          continue;
        }
        report.checked++;
        let sourceId: string | null = null,
          website: VenueWebsite | null = null,
          error: string | null = null;
        try {
          const existing = known.data?.find(
            (s) =>
              s.country === venue.country &&
              s.city &&
              norm(metroCity(venue.country, s.city)) ===
                norm(metroCity(venue.country, venue.city)) &&
              norm(cleanedName(s.venue || "")) === norm(cleanedName(venue.name)),
          );
          // Respect an intentional pause. A failing seed URL must not prevent looking up
          // the venue's current official site (e.g. a retired /programacion endpoint).
          if (existing && (!existing.enabled || (!existing.failures && !existing.last_error)))
            sourceId = existing.id;
          else {
            website = await discoverVenueWebsite(
              venue,
              Math.min(deadline, Date.now() + 18000),
              Boolean(existing?.last_error || existing?.failures),
            );
            if (!website) throw new Error("official-website-identity-or-city-not-confirmed");
            const added = await db
              .from("ge_agenda_sources")
              .upsert(
                {
                  name: venue.name,
                  url: website.url,
                  country: venue.country,
                  city: website.city,
                  venue: cleanedName(venue.name),
                  timezone: venue.timezone,
                  format: "auto",
                  enabled: true,
                },
                { onConflict: "url", ignoreDuplicates: true },
              )
              .select("id")
              .maybeSingle();
            if (added.error) throw new Error(`discovery-source-store-${added.error.code}`);
            sourceId = added.data?.id || null;
            if (!sourceId) {
              const shared = await db
                .from("ge_agenda_sources")
                .select("id,country,venue")
                .eq("url", website.url)
                .maybeSingle();
              if (shared.error) throw new Error(`discovery-source-shared-${shared.error.code}`);
              if (
                shared.data &&
                (shared.data.country !== venue.country ||
                  (shared.data.venue &&
                    norm(cleanedName(shared.data.venue)) !== norm(cleanedName(venue.name))))
              )
                throw new Error("official-website-shared-by-other-venue");
              sourceId = shared.data?.id || null;
            }
            if (!sourceId) throw new Error("discovery-source-no-confirmation");
          }
          if (existing?.last_error && website?.url === existing.url) {
            error = "official-source-still-unreadable: " + existing.last_error;
            report.review++;
          } else report.linked++;
        } catch (e) {
          error = e instanceof Error ? e.message : "discovery-failed";
          if (/discovery-http-429|provider-cooldown/.test(error)) providerPaused = true;
          report.review++;
        }
        const written = await db
          .from("ge_agenda_venues")
          .update({
            discovery_state: sourceId && !error ? "linked" : "review",
            discovery_source_id: sourceId,
            discovery_checked_at: new Date().toISOString(),
            discovery_next_at: new Date(
              Date.now() +
                (sourceId && !error
                  ? 30 * 86400000
                  : error && !/identity-or-city-not-confirmed|shared-by-other-venue/.test(error)
                    ? 3600000
                    : 7 * 86400000),
            ).toISOString(),
            discovery_attempts: venue.discovery_attempts + 1,
            discovery_error: error,
            ...(website
              ? { discovery_evidence_url: website.evidenceUrl, discovery_website: website.url }
              : {}),
            discovery_lease_id: null,
            discovery_lease_until: null,
          })
          .eq("id", venue.id)
          .eq("discovery_lease_id", runId);
        if (written.error) report.errors.push(`discovery-log-${written.error.code}`);
      }
    }),
  );
  return report;
}
