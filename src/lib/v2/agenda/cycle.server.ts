import { agendaDb } from "./db.server";
import type { AgendaDb, SourceRow } from "./db.server";
import { collectAgendaSource } from "./collect.server";
import { norm } from "./catalog";
import type { EventCandidate } from "./parse";
import { chooseEventPhoto, type AgendaPhoto } from "./photos.server";
import { reserveEventPhoto, repairRepeatedCovers } from "./distinct-covers.server";
import { verifyImage } from "./transport.server";
import { slugify } from "../ingest/text";
import { discoverAgendaSources, type DiscoveryReport } from "./discover.server";
import { getAgendaTargets } from "./targets.server";
import { registerCatalogSources } from "./catalog-sources.server";
import { compareAgendaAreas, recordCityChange, type CoverageTargets } from "./targets";
const INSTANT_FIELDS = new Set(["starts_at", "ends_at", "agenda_visible_until"]);
export function sameEventFields(
  row: Record<string, unknown>,
  fields: Record<string, unknown>,
): boolean {
  return Object.entries(fields).every(
    ([key, value]) =>
      row[key] === value ||
      (INSTANT_FIELDS.has(key) &&
        typeof row[key] === "string" &&
        typeof value === "string" &&
        Number.isFinite(Date.parse(value)) &&
        Date.parse(String(row[key])) === Date.parse(value)),
  );
}
function eventFields(event: EventCandidate, source: SourceRow, key: string) {
  return {
    title: event.title,
    starts_at: event.startsAt,
    ends_at: event.endsAt,
    country: event.country,
    city: event.city,
    venue: event.venue,
    category: event.category,
    ticket_url: event.ticketUrl,
    source_name: source.name,
    source_url: event.sourceUrl,
    agenda_source_id: source.id,
    agenda_fingerprint: key,
    agenda_timezone: event.timezone || source.timezone,
    agenda_date_precision: event.datePrecision,
    agenda_starts_on: event.startsOn,
    agenda_visible_until: event.visibleUntil,
    agenda_status: event.status,
  };
}
export interface AgendaCycleReport {
  runId: string;
  sources: number;
  checked: number;
  detected: number;
  created: number;
  updated: number;
  unchanged: number;
  review: number;
  reviewReasons: Record<string, number>;
  reviewWaiting: number;
  errors: string[];
  covers?: { checked: number; repaired: number; review: number; errors: string[] };
  discovery?: DiscoveryReport;
  recoveredSources?: Array<{ name: string; previousUrl: string; status: number }>;
  coverage?: CoverageTargets;
  catalog?: { added: number; errors: string[] };
  publications: Array<{ id: string; url: string; title: string }>;
}
export async function eventFingerprint(e: EventCandidate): Promise<string> {
  const value = [
    e.country,
    norm(e.city),
    norm(e.venue),
    norm(e.title),
    e.datePrecision === "date" ? e.startsOn : e.startsAt,
  ].join("|");
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function review(
  db: AgendaDb,
  source: SourceRow,
  key: string,
  event: EventCandidate,
  reason: string,
) {
  const { error } = await db.from("ge_agenda_reviews").upsert(
    {
      fingerprint: key,
      source_id: source.id,
      reason,
      event: event as never,
      retry_after: new Date(
        Date.now() +
          (reason.startsWith("photo-source-") || reason === "photo-budget-exhausted"
            ? 30 * 60000
            : 6 * 3600000),
      ).toISOString(),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "fingerprint" },
  );
  if (error) throw new Error(`review-store-${error.code}`);
}
/** One source has one DB lease; retries and concurrent cron calls cannot process it together. */
export async function runAgendaCycle(): Promise<AgendaCycleReport> {
  const db = await agendaDb();
  const runId = crypto.randomUUID();
  const deadline = Date.now() + 200000;
  const result: AgendaCycleReport = {
    runId,
    sources: 0,
    checked: 0,
    detected: 0,
    created: 0,
    updated: 0,
    unchanged: 0,
    review: 0,
    reviewReasons: {},
    reviewWaiting: 0,
    errors: [],
    publications: [],
  };
  const run = await db.from("ge_agenda_runs").insert({ id: runId, status: "running", report: {} });
  if (run.error) throw new Error(`agenda-not-installed-or-unavailable: ${run.error.code}`);
  result.coverage = await getAgendaTargets(db);
  result.errors.push(...result.coverage.errors);
  result.catalog = await registerCatalogSources(db);
  result.errors.push(...result.catalog.errors);
  result.discovery = await discoverAgendaSources(db, runId, Math.min(deadline, Date.now() + 35000));
  result.errors.push(...result.discovery.errors);
  const claim = await db.rpc("ge_claim_agenda_sources", { p_run_id: runId, p_limit: 40 });
  if (claim.error) {
    await db
      .from("ge_agenda_runs")
      .update({
        status: "failed",
        finished_at: new Date().toISOString(),
        report: { error: claim.error.code },
      })
      .eq("id", runId);
    throw new Error(`agenda-claim-${claim.error.code}`);
  }
  let failedSources = 0;
  const sources = [...(claim.data || [])].sort((a, b) =>
    compareAgendaAreas(a, b, result.coverage!),
  );
  result.sources = sources.length;
  const photos = new Map<string, Promise<boolean>>();
  const licensedPhotos = new Map<string, Promise<AgendaPhoto[]>>();
  function countReview(reason: string, waiting = false) {
    result.review++;
    result.reviewReasons[reason] = (result.reviewReasons[reason] || 0) + 1;
    if (waiting) result.reviewWaiting++;
  }
  result.covers = await repairRepeatedCovers(
    db,
    Math.min(deadline, Date.now() + 60000),
    licensedPhotos,
  );
  if (
    result.covers.errors.some(
      (e) => e.startsWith("cover-repair-") || e.startsWith("cover-mismatch-"),
    )
  )
    result.errors.push(...result.covers.errors);
  async function processSource(source: SourceRow) {
    let attempted = false;
    let nextCursor = source.cursor,
      pendingUrls = source.pending_urls,
      failures = source.failures,
      error: string | null = null,
      detected = 0,
      checked = 0;
    try {
      if (Date.now() >= deadline) return;
      attempted = true;
      const collected = await collectAgendaSource(source, deadline);
      if (collected.recoveredFrom) {
        (result.recoveredSources ||= []).push({
          name: source.name,
          previousUrl: collected.recoveredFrom.url,
          status: collected.recoveredFrom.status,
        });
      }
      failures = 0;
      nextCursor = collected.cursor;
      if (Array.isArray(source.pending_urls)) pendingUrls = collected.pendingUrls;
      detected = collected.candidates.length;
      checked = collected.checked;
      result.checked += checked;
      result.detected += detected;
      if (!detected) error = collected.issues[0] || "no-structured-events";
      else if (collected.issues.length) error = collected.issues.slice(0, 3).join("; ");
      let imageAttempts = 0;
      const ordered = [...collected.candidates].sort(
        (a, b) =>
          Number(a.status === "scheduled") - Number(b.status === "scheduled") ||
          compareAgendaAreas(a, b, result.coverage!),
      );
      for (const event of ordered.slice(0, 150)) {
        if (Date.now() >= deadline || imageAttempts >= 12) break;
        const key = await eventFingerprint(event);
        // Managed rows are never edited through an unrelated source or over manual content.
        const lookup = await db
          .from("ge_events")
          .select("*")
          .eq("agenda_fingerprint" as never, key)
          .maybeSingle();
        if (lookup.error) throw new Error(`event-read-${lookup.error.code}`);
        const existing = lookup.data as
          | (Record<string, unknown> & { id: string; image_url: string | null })
          | null;
        if (existing && existing.agenda_source_id !== source.id) {
          result.unchanged++;
          continue;
        }
        if (!existing) {
          const legacy = await db
            .from("ge_events")
            .select("id,title,starts_at")
            .eq("source_url", event.sourceUrl)
            .is("agenda_source_id" as never, null)
            .limit(30);
          if (legacy.error) throw new Error(`event-dedup-${legacy.error.code}`);
          if (
            legacy.data?.some(
              (row) =>
                norm(row.title) === norm(event.title) &&
                row.starts_at?.slice(0, 10) === event.startsOn,
            )
          ) {
            result.unchanged++;
            continue;
          }
          const prior = await db
            .from("ge_agenda_reviews")
            .select("retry_after,reason")
            .eq("fingerprint", key)
            .maybeSingle();
          if (prior.error) throw new Error(`review-read-${prior.error.code}`);
          if (prior.data && Date.parse(prior.data.retry_after) > Date.now()) {
            countReview(prior.data.reason || "review-reason-unavailable", true);
            continue;
          }
        }
        if (existing && event.status !== "scheduled") {
          if (existing.agenda_status === event.status) {
            result.unchanged++;
            continue;
          }
          const archived = await db
            .from("ge_events")
            .update({ agenda_status: event.status } as never)
            .eq("id", existing.id);
          if (archived.error) throw new Error(`event-status-${archived.error.code}`);
          result.updated++;
          if (existing.agenda_status === "scheduled")
            recordCityChange(result.coverage!, event.country, event.city, -1, event.venue);
          continue;
        }
        const facts = eventFields(event, source, key);
        // Previously the same first twelve published images exhausted the photo budget
        // on every pass, so subsequent valid events could never be reached.
        if (
          existing?.image_url &&
          existing.agenda_image_license &&
          existing.agenda_image_credit &&
          existing.agenda_image_source &&
          sameEventFields(existing, facts) &&
          (!event.imageLicense || !event.image || event.image === existing.image_url)
        ) {
          result.unchanged++;
          continue;
        }
        let selectedPhoto: AgendaPhoto | null = null;
        try {
          selectedPhoto = await chooseEventPhoto(db, event, deadline, licensedPhotos, (photo) =>
            reserveEventPhoto(db, key, photo, existing?.id || null),
          );
        } catch (e) {
          const message = "photo-source-" + (e instanceof Error ? e.message : "unavailable");
          await review(db, source, key, event, message);
          countReview(message);
          result.errors.push(`${source.name}: ${message}`);
          error = message;
          continue;
        }
        const image = selectedPhoto?.url || existing?.image_url || null;
        if (
          image &&
          !selectedPhoto &&
          !(await reserveEventPhoto(
            db,
            key,
            { url: image, credit: "", license: "", source: event.sourceUrl, caption: "" },
            existing?.id || null,
          ))
        ) {
          await review(db, source, key, event, "no-distinct-verified-photo");
          countReview("no-distinct-verified-photo");
          continue;
        }
        if (!image) {
          // Running out of this pass's time is not evidence that a licensed image does not exist.
          const reason =
            Date.now() + 15000 >= deadline
              ? "photo-budget-exhausted"
              : "no-verified-open-license-photo";
          await review(db, source, key, event, reason);
          countReview(reason);
          continue;
        }
        if (!photos.has(image)) {
          imageAttempts++;
          photos.set(image, verifyImage(image, source.url));
        }
        if (!(await photos.get(image))) {
          await review(db, source, key, event, "image-not-accessible");
          countReview("image-not-accessible");
          continue;
        }
        if (event.status !== "scheduled" && !existing) {
          await review(db, source, key, event, `event-${event.status}`);
          countReview(`event-${event.status}`);
          continue;
        }
        const fields = {
          ...facts,
          image_url: image,
          ...(selectedPhoto
            ? {
                agenda_image_credit: selectedPhoto.credit,
                agenda_image_license: selectedPhoto.license,
                agenda_image_source: selectedPhoto.source,
                agenda_image_caption: selectedPhoto.caption,
              }
            : {}),
        };
        const description = `${event.title} · ${event.venue} · ${event.city}. Información de la cartelera de ${source.name}.`;
        if (existing) {
          const changed = !sameEventFields(existing, fields);
          if (!changed) {
            result.unchanged++;
            continue;
          }
          const update = await db
            .from("ge_events")
            .update(fields as never)
            .eq("id", existing.id);
          if (update.error) throw new Error(`event-update-${update.error.code}`);
          result.updated++;
          if (existing.agenda_status !== "scheduled" && event.status === "scheduled")
            recordCityChange(result.coverage!, event.country, event.city, 1, event.venue);
        } else {
          const slug = `${(slugify(event.title) || "evento").slice(0, 65)}-${event.startsOn}-${key.slice(0, 10)}`;
          const insert = await db
            .from("ge_events")
            .insert({ ...fields, slug, description, is_featured: false, keywords: [] } as never)
            .select("id,slug")
            .maybeSingle();
          if (insert.error?.code === "23505") {
            result.unchanged++;
            continue;
          }
          if (insert.error || !insert.data)
            throw new Error(`event-insert-${insert.error?.code || "no-confirmation"}`);
          result.created++;
          recordCityChange(result.coverage!, event.country, event.city, 1, event.venue);
          result.publications.push({
            id: insert.data.id,
            title: event.title,
            url: `https://glamouryestilo.com/agenda/${insert.data.slug}`,
          });
        }
        // Separate the supplied metro inventory from the city actually verified in the source.
        const venueKey = norm(event.venue);
        const venue = await db
          .from("ge_agenda_venues")
          .select("id,status")
          .eq("country", event.country)
          .eq("venue_key", venueKey)
          .limit(1)
          .maybeSingle();
        if (venue.error) throw new Error(`venue-read-${venue.error.code}`);
        if (venue.data) {
          const write = await db
            .from("ge_agenda_venues")
            .update({
              status: "verified",
              verified_city: event.city,
              source_url: event.sourceUrl,
              verified_at: new Date().toISOString(),
            })
            .eq("id", venue.data.id);
          if (write.error) throw new Error(`venue-update-${write.error.code}`);
        } else {
          const write = await db.from("ge_agenda_venues").upsert(
            {
              country: event.country,
              country_name: event.country,
              city: event.city,
              name: event.venue,
              venue_key: venueKey,
              timezone: source.timezone,
              status: "verified",
              verified_city: event.city,
              source_url: event.sourceUrl,
              verified_at: new Date().toISOString(),
            },
            { onConflict: "country,city,venue_key", ignoreDuplicates: true },
          );
          if (write.error) throw new Error(`venue-store-${write.error.code}`);
        }
        const resolved = await db.from("ge_agenda_reviews").delete().eq("fingerprint", key);
        if (resolved.error) throw new Error(`review-resolve-${resolved.error.code}`);
      }
    } catch (e) {
      failedSources++;
      failures = source.failures + 1;
      error = e instanceof Error ? e.message : "source-error";
      result.errors.push(`${source.name}: ${error}`);
    } finally {
      const delay = failures ? Math.min(24 * 60, 30 * 2 ** Math.min(failures, 5)) : 30;
      const update = await db
        .from("ge_agenda_sources")
        .update({
          cursor: nextCursor,
          ...(pendingUrls ? { pending_urls: pendingUrls } : {}),
          failures,
          ...(attempted ? { last_checked_at: new Date().toISOString() } : {}),
          ...(detected ? { last_success_at: new Date().toISOString() } : {}),
          last_candidates: attempted ? detected : source.last_candidates,
          last_error: attempted ? error : source.last_error,
          next_check_at: attempted
            ? new Date(Math.floor(Date.now() / 1800000) * 1800000 + delay * 60000).toISOString()
            : source.next_check_at,
          lease_id: null,
          lease_until: null,
        })
        .eq("id", source.id)
        .eq("lease_id", runId);
      if (update.error) result.errors.push(`${source.name}: source-log-${update.error.code}`);
    }
  }
  let index = 0;
  await Promise.all(
    Array.from({ length: Math.min(4, sources.length) }, async () => {
      while (index < sources.length) {
        const source = sources[index++];
        await processSource(source);
      }
    }),
  );
  const status = result.errors.length
    ? failedSources >= sources.length
      ? "failed"
      : "partial"
    : "completed";
  const finish = await db
    .from("ge_agenda_runs")
    .update({ finished_at: new Date().toISOString(), status, report: result as never })
    .eq("id", runId);
  if (finish.error) throw new Error(`agenda-report-${finish.error.code}`);
  return result;
}
