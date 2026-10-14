import { adminAgendaDb } from "./db.server";
import { discoveredVenues } from "./venue-discovery";
import { extractAgendaEvents } from "./extract";
import { fetchSource, sourceFailure } from "../editorial/sources/transport.server";
import { agendaFeedLinks } from "./feed-discovery";
import { agendaDetailLinks } from "./discovery";
import { nextCheckDelay } from "./policy";
import { saveEvent } from "./store.server";
import { ticketmasterAsJsonLd } from "./ticketmaster";
import { checkTicketLink } from "./ticketing.server";
import { sha1, slugify } from "../news-utils";

export async function boundedHtml(url: string, request: typeof fetch = fetch) {
  const r = await fetchSource(
    url,
    {
      signal: AbortSignal.timeout(8000),
      headers: {
        "User-Agent": "GlamourEstiloAgenda/1.0 (+https://glamouryestilo.com/contacto)",
        Accept:
          "text/html,application/json,application/rss+xml,application/atom+xml,application/xml",
      },
    },
    request,
  );
  if (!r.ok) throw new Error(`http-${r.status}`);
  const reader = r.body?.getReader();
  if (!reader) throw new Error("empty-body");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 2_000_000) throw new Error("source-too-large");
      chunks.push(value);
    }
  } finally {
    await reader.cancel();
  }
  const all = new Uint8Array(size);
  let i = 0;
  for (const chunk of chunks) {
    all.set(chunk, i);
    i += chunk.length;
  }
  return new TextDecoder().decode(all);
}
export async function runAgendaCycle() {
  if (process.env.AGENDA_AUTOMATION_ENABLED !== "true")
    return {
      paused: true,
      sources: 0,
      updated: 0,
      issues: ["AGENDA_AUTOMATION_ENABLED pendiente"],
    };
  const db = await adminAgendaDb();
  const now = new Date();
  const deadline = Date.now() + 90_000;
  const [sources, venues, cities] = await Promise.all([
    db
      .from("agenda_sources")
      .select("*")
      .eq("enabled", true)
      .lte("next_check_at", now.toISOString())
      .order("next_check_at")
      .limit(5),
    db.from("agenda_venues").select("*").eq("is_verified", true).limit(10000),
    db.from("agenda_cities").select("*").limit(5000),
  ]);
  if (sources.error || venues.error || cities.error) throw new Error("Agenda no instalada");
  let updated = 0;
  let processedSources = 0;
  const issues: string[] = [];
  for (const source of sources.data ?? []) {
    if (Date.now() > deadline) break;
    // Claim via conditional update prevents overlapping workers from checking the
    // same source concurrently. Expired claims are retried after thirty minutes.
    const claimed = await db
      .from("agenda_sources")
      .update({ next_check_at: new Date(Date.now() + 30 * 60000).toISOString() })
      .eq("id", source.id)
      .eq("next_check_at", source.next_check_at)
      .select("id");
    if (claimed.error || !claimed.data?.length) continue;
    processedSources++;
    let checked = 0;
    let result = "ok";
    let delay = 24;
    try {
      if (source.format === "manual") throw new Error("manual-source");
      let html: string;
      if (source.format === "ticketmaster") {
        const key = process.env.TICKETMASTER_API_KEY;
        if (!key) throw new Error("provider-key-and-contract-pending");
        const url = new URL(source.url);
        if (url.hostname !== "app.ticketmaster.com" || url.pathname !== "/discovery/v2/events.json")
          throw new Error("provider-key-and-contract-pending");
        url.searchParams.set("apikey", key);
        url.searchParams.set("size", "100");
        url.searchParams.set("sort", "date,asc");
        html = ticketmasterAsJsonLd(JSON.parse(await boundedHtml(url.href)));
      } else html = await boundedHtml(source.url);
      const pages = [{ url: source.url, html }];
      if (source.format === "jsonld" || source.format === "rss") {
        const discovered = (
          source.format === "rss"
            ? agendaFeedLinks(html, source.url)
            : agendaDetailLinks(html, source.url)
        ).map((url) => ({
          source_id: source.id,
          url,
        }));
        if (discovered.length) {
          const saved = await db
            .from("agenda_source_pages")
            .upsert(discovered, { onConflict: "source_id,url", ignoreDuplicates: true });
          if (saved.error) throw new Error("discovery-save-failed");
        }
        const pending = await db
          .from("agenda_source_pages")
          .select("*")
          .eq("source_id", source.id)
          .lte("next_check_at", now.toISOString())
          .order("next_check_at")
          .limit(3);
        if (pending.error) throw new Error("discovery-read-failed");
        for (const page of pending.data ?? []) {
          if (Date.now() > deadline) break;
          try {
            const body = await boundedHtml(page.url);
            pages.push({ url: page.url, html: body });
            const more = agendaDetailLinks(body, page.url).map((url) => ({
              source_id: source.id,
              url,
            }));
            if (more.length) {
              const saved = await db
                .from("agenda_source_pages")
                .upsert(more, { onConflict: "source_id,url", ignoreDuplicates: true });
              if (saved.error) issues.push(`${source.id}:discovery-save-failed`);
            }
            await db
              .from("agenda_source_pages")
              .update({
                last_checked_at: new Date().toISOString(),
                last_result: "ok",
                next_check_at: new Date(Date.now() + 24 * 3600000).toISOString(),
              })
              .eq("id", page.id);
          } catch (error) {
            const failure = sourceFailure(error);
            issues.push(`${source.id}:${failure}`);
            await db
              .from("agenda_source_pages")
              .update({
                last_checked_at: new Date().toISOString(),
                last_result: failure,
                next_check_at: new Date(Date.now() + 6 * 3600000).toISOString(),
              })
              .eq("id", page.id);
          }
        }
      }
      let closest = 999;
      let rejected = 0;
      for (const page of pages) {
        const newVenues = discoveredVenues(
          page.html,
          page.url,
          cities.data ?? [],
          venues.data ?? [],
          source.city_id,
        );
        if (newVenues.length) {
          const saved = await db
            .from("agenda_venues")
            .upsert(newVenues as never, { onConflict: "slug", ignoreDuplicates: true });
          if (saved.error) issues.push(`${source.id}:venue-discovery-save-failed`);
        }
        const extracted = extractAgendaEvents(
          page.html,
          page.url,
          venues.data ?? [],
          cities.data ?? [],
          source.city_id,
        );
        rejected += extracted.issues.length;
        if (page.url !== source.url && extracted.items.length) {
          const days = Math.min(
            ...extracted.items.flatMap((i) =>
              i.occurrences.map((o) =>
                Math.ceil((Date.parse(o.local_date) - now.getTime()) / 86400000),
              ),
            ),
          );
          const updatedPage = await db
            .from("agenda_source_pages")
            .update({
              next_check_at: new Date(Date.now() + nextCheckDelay(days) * 3600000).toISOString(),
            })
            .eq("source_id", source.id)
            .eq("url", page.url);
          if (updatedPage.error) issues.push(`${source.id}:page-schedule-failed`);
        }

        eventLoop: for (const input of extracted.items) {
          if (Date.now() > deadline) break;
          const hash = await sha1(input.event.identity_key);
          let old = await db
            .from("agenda_events")
            .select("*")
            .eq("identity_key", input.event.identity_key)
            .maybeSingle();
          if (old.error) throw new Error("lookup-failed");
          if (!old.data && input.status_explicit && input.event.status === "rescheduled") {
            const candidates = await db
              .from("agenda_events")
              .select("*")
              .eq("source_url", input.event.source_url)
              .eq("name", input.event.name)
              .limit(2);
            if (candidates.error) throw new Error("lookup-failed");
            if (candidates.data?.length === 1) {
              old = { ...old, data: candidates.data[0], error: null };
              input.event.identity_key = candidates.data[0].identity_key;
            }
          }

          // Cross-source duplicates: same verified venue/name and compatible
          // function date/time. Ambiguity is reviewed, not guessed.
          if (!old.data) {
            const candidates = await db
              .from("agenda_events")
              .select("*")
              .eq("venue_id", input.event.venue_id)
              .eq("name", input.event.name)
              .limit(10);
            if (candidates.error) throw new Error("lookup-failed");
            const matches = [];
            let ambiguousFunction = false;
            for (const candidate of candidates.data ?? []) {
              const funcs = await db
                .from("agenda_occurrences")
                .select("*")
                .eq("event_id", candidate.id);
              if (funcs.error) throw new Error("occurrence-read-failed");
              const pairs = input.occurrences.map((o) =>
                (funcs.data ?? []).filter(
                  (p) =>
                    p.local_date === o.local_date &&
                    (!p.local_time ||
                      !o.local_time ||
                      p.local_time.slice(0, 5) === o.local_time.slice(0, 5)),
                ),
              );
              if (pairs.some((p) => p.length > 1)) ambiguousFunction = true;
              if (pairs.some((p) => p.length === 1)) matches.push({ candidate, pairs });
            }
            if (matches.length > 1 || ambiguousFunction) {
              issues.push(`${source.id}:cross-source-duplicate-ambiguous`);
              continue;
            }
            if (matches.length === 1) {
              const m = matches[0];
              old = { ...old, data: m.candidate, error: null };
              input.event.identity_key = m.candidate.identity_key;
              input.occurrences.forEach((o, j) => {
                if (m.pairs[j].length === 1) o.source_key = m.pairs[j][0].source_key;
              });
            }
          }
          input.event.slug =
            old.data?.slug ??
            `${
              slugify(input.event.name)
                .replace(/[^a-z0-9-]/g, "-")
                .replace(/-+/g, "-")
                .replace(/^-|-$/g, "") || "evento"
            }-${hash.slice(0, 8)}`;
          input.event.source_id = source.id;
          if (old.data) {
            // Never overwrite editorial descriptions or licensed covers with source prose.
            const previous = old.data;
            if (!input.status_explicit) {
              input.event.status = previous.status;
              input.occurrences.forEach((o) => (o.status = previous.status));
            }
            input.event.description = previous.description;
            input.event.image_url = previous.image_url;
            input.event.image_alt = previous.image_alt;
            input.event.image_credit = previous.image_credit;
            input.event.image_license = previous.image_license;
            input.event.image_license_url = previous.image_license_url;
            input.event.image_source_url = previous.image_source_url;
            input.event.image_permission = previous.image_permission;
            input.event.related_article_ids = previous.related_article_ids;
            input.event.is_published = previous.is_published;
          }
          // Date-derived keys cannot confidently match a reprogrammed occurrence:
          // keep it pending instead of inventing continuity.
          if (old.data) {
            const funcs = await db
              .from("agenda_occurrences")
              .select("*")
              .eq("event_id", old.data.id);
            if (funcs.error) throw new Error("occurrence-read-failed");
            const keys = new Set((funcs.data ?? []).map((o) => o.source_key));
            if (!input.status_explicit) {
              for (const occurrence of input.occurrences) {
                const previous = (funcs.data ?? []).find(
                  (o) => o.source_key === occurrence.source_key,
                );
                if (previous) occurrence.status = previous.status;
                else if (["cancelled", "postponed"].includes(old.data.status)) {
                  issues.push(`${source.id}:state-update-needs-explicit-proof`);
                  continue eventLoop;
                }
              }
            }

            if (
              input.event.status === "rescheduled" &&
              input.occurrences.some((o) => !keys.has(o.source_key))
            ) {
              issues.push(`${source.id}:reschedule-needs-stable-function-id`);
              continue;
            }
          }
          try {
            await saveEvent(db, input);
          } catch (error) {
            // One rejected event must not discard the rest of the official listing.
            console.error(
              "[agenda] save rejected",
              source.name,
              input.event.name.slice(0, 80),
              error instanceof Error ? error.message.slice(0, 200) : "unknown",
            );
            issues.push(`${source.id}:save-rejected`);
            rejected++;
            continue;
          }
          checked++;
          updated++;
          closest = Math.min(
            closest,
            ...input.occurrences.map((o) =>
              Math.ceil((Date.parse(o.local_date) - now.getTime()) / 86400000),
            ),
          );
        }
      }
      delay = nextCheckDelay(closest);
      if (rejected) result = `review:${rejected}`;
      if (!checked && !rejected) result = "no-structured-events";
    } catch (error) {
      const msg = error instanceof Error ? error.message : "unknown";
      console.error("[agenda] source failed", source.name, msg.slice(0, 200));
      result =
        /^(http-\d+|provider-key-and-contract-pending|manual-source|source-too-large|empty-body|lookup-failed|occurrence-read-failed|discovery-save-failed|discovery-read-failed|unsafe-feed)$/.test(
          msg,
        )
          ? msg
          : sourceFailure(error);
      issues.push(`${source.id}:${result}`);
      delay = 6;
    }
    if (source.format === "jsonld" || source.format === "rss") {
      const backlog = await db
        .from("agenda_source_pages")
        .select("id", { head: true, count: "exact" })
        .eq("source_id", source.id)
        .lte("next_check_at", new Date().toISOString());
      if (!backlog.error && (backlog.count ?? 0) > 0) delay = Math.min(delay, 0.5);
    }
    const log = await db.from("agenda_checks").insert({
      source_id: source.id,
      checked_at: new Date().toISOString(),
      result,
      items: checked,
    });
    if (log.error) issues.push(`${source.id}:log-failed`);
    const status = await db
      .from("agenda_sources")
      .update({
        last_checked_at: new Date().toISOString(),
        last_result: result,
        next_check_at: new Date(Date.now() + delay * 3600000).toISOString(),
      })
      .eq("id", source.id);
    if (status.error) issues.push(`${source.id}:status-update-failed`);
  }
  const ticketRows = await db
    .from("agenda_occurrences")
    .select("*")
    .not("ticket_url", "is", null)
    .or(
      `ticket_checked_at.is.null,ticket_checked_at.lt.${new Date(Date.now() - 86400000).toISOString()}`,
    )
    .order("local_date")
    .limit(10);
  if (ticketRows.error) issues.push("ticket-check-query-failed");
  for (const o of ticketRows.data ?? []) {
    if (Date.now() > deadline) break;
    if (o.ticket_url) {
      const result = await checkTicketLink(o.ticket_url, o.source_url);
      const saved = await db
        .from("agenda_occurrences")
        .update({ ticket_checked_at: new Date().toISOString(), ticket_check_result: result })
        .eq("id", o.id);
      if (saved.error) issues.push("ticket-check-write-failed");
    }
  }
  return { paused: false, sources: processedSources, updated, issues };
}
