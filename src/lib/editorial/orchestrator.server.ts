import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { collectExternalDrafts } from "./sources/external.server";
import { collectProfileDrafts } from "./generators/profiles.server";
import { collectGuideDrafts } from "./generators/guides.server";
import { collectSpecialDrafts } from "./generators/specials.server";
import { collectRankingDrafts } from "./generators/rankings.server";
import { publishDrafts } from "./publish.server";
import { selectCycleDrafts, diverseSourceOrder } from "./selection";
import { publicationReviewReason } from "./policy";
import { checkEditorialDatabase } from "./database-check.server";
import { collectTicketmasterDrafts } from "./sources/ticketmaster.server";
import { editorialRuntimeConfig } from "./runtime-config.server";
import { unseenDrafts } from "./unseen-drafts.server";
import { enrichEventPhotos } from "./sources/commons-photo.server";
import { corroborateEvents } from "./corroboration";

export async function runEditorialCycle(
  options: { dryRun?: boolean; inspectWhilePaused?: boolean; pilot?: boolean } = {},
) {
  const startedAt = new Date().toISOString();
  const paused = editorialRuntimeConfig().paused;
  // Publishing requires an explicit switch after the draft pilot is validated.
  const draftsOnly = !!options.pilot || editorialRuntimeConfig().draftsOnly;
  const reviewLabel = options.pilot
    ? "Piloto automático: pendiente de revisión editorial"
    : "Pendiente de redacción y revisión editorial en ChatGPT";
  if (paused && !(options.dryRun && options.inspectWhilePaused)) {
    return {
      startedAt,
      paused: true,
      dryRun: !!options.dryRun,
      inserted: 0,
      published: 0,
      queued: 0,
    };
  }
  // Validate source configuration before writing logs or collecting any candidates.
  const { registeredSources } = await import("./sources/registry.server");
  const configured = registeredSources();
  const database = await checkEditorialDatabase([
    "celebridades",
    "certamenes",
    "moda",
    ...configured.map((source) => source.category),
  ]);
  if (!database.ready) {
    if (options.dryRun)
      return {
        startedAt,
        dryRun: true,
        paused,
        draftsOnly,
        inserted: 0,
        blocked: true,
        database,
        warnings: [
          "database-preflight: revisar columnas editoriales y categorías antes del piloto",
        ],
        candidates: [],
      };
    throw new Error(
      "database-preflight: revisar columnas editoriales y categorías antes de escribir",
    );
  }
  const warnings: string[] = [];
  const [external, profiles, rankings] = await Promise.all([
    Promise.all([
      process.env.TICKETMASTER_API_KEY
        ? collectTicketmasterDrafts((issue) => warnings.push(issue))
        : Promise.resolve([]),
      collectExternalDrafts((issue) => warnings.push(issue)),
    ]).then((groups) => groups.flat()),
    collectProfileDrafts(3),
    collectRankingDrafts(),
  ]);
  const freshExternal = await unseenDrafts(corroborateEvents(external));
  const illustrated = await enrichEventPhotos(diverseSourceOrder(freshExternal), (issue) =>
    warnings.push(issue),
  );
  const selected = selectCycleDrafts(
    await unseenDrafts([
      ...illustrated,
      ...profiles,
      ...rankings,
      ...collectGuideDrafts(1),
      ...collectSpecialDrafts(1),
    ]),
  );
  const sources = Object.fromEntries(
    [...new Set(external.map((draft) => draft.sourceName))].map((name) => [
      name,
      external.filter((draft) => draft.sourceName === name).length,
    ]),
  );
  // A pilot can write at most one complete, sourced event, always privately.
  const balanced = options.pilot
    ? selected
        .filter(
          (draft) => draft.evidence?.kind === "structured_event" && !publicationReviewReason(draft),
        )
        .slice(0, 1)
    : selected;
  if (options.dryRun) {
    return {
      startedAt,
      dryRun: true,
      paused,
      draftsOnly,
      pilot: !!options.pilot,
      database,
      externalFetched: external.length,
      freshExternal: freshExternal.length,
      sources,
      realPhotos: illustrated.filter((draft) => !!draft.photo).length,
      inserted: 0,
      warnings,
      candidates: balanced.map((d) => ({
        title: d.title,
        source: d.sourceName,
        url: d.sourceUrl,
        disposition: publicationReviewReason(d) || draftsOnly ? "review" : "publish",
        reason: publicationReviewReason(d) ?? (draftsOnly ? reviewLabel : null),
        photograph: d.photo
          ? {
              url: d.photo.url,
              subject: d.photo.subject,
              credit: d.photo.credit,
              source: d.photo.pageUrl,
              license: d.photo.license,
              licenseUrl: d.photo.licenseUrl,
              scope: d.photo.scope,
            }
          : null,
        supportingSources: d.supportingSources ?? [{ name: d.sourceName, url: d.sourceUrl }],
      })),
    };
  }
  if (options.pilot && !balanced.length)
    return {
      startedAt,
      pilot: true,
      draftsOnly: true,
      blocked: true,
      inserted: 0,
      published: 0,
      queued: 0,
      warnings,
      reasons: ["pilot-no-verified-event"],
    };
  const { data: log, error: logError } = await supabaseAdmin
    .from("ingestion_logs")
    .insert({ status: "running" })
    .select("id")
    .single();
  if (logError) throw new Error(`No se puede registrar el ciclo: ${logError.message}`);
  const result = await publishDrafts(balanced, { draftsOnly, reviewLabel });
  const { error } = await supabaseAdmin
    .from("ingestion_logs")
    .update({
      finished_at: new Date().toISOString(),
      status: result.reasons.some((r) => /^(insert|error):/.test(r)) ? "failed" : "completed",
      items_fetched: external.length,
      items_inserted: result.inserted,
      items_skipped: result.skipped,
      error_message: [...warnings, ...result.reasons].slice(0, 6).join(" | ") || null,
    })
    .eq("id", log.id);
  if (error) throw new Error(`No se puede cerrar el registro del ciclo: ${error.message}`);
  return {
    startedAt,
    finishedAt: new Date().toISOString(),
    externalFetched: external.length,
    freshExternal: freshExternal.length,
    sources,
    realPhotos: illustrated.filter((draft) => !!draft.photo).length,
    draftsOnly,
    pilot: !!options.pilot,
    candidates: balanced.length,
    warnings,
    ...result,
  };
}
