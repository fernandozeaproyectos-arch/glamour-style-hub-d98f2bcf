import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { collectExternalDrafts } from "./sources/external.server";
import { collectProfileDrafts } from "./generators/profiles.server";
import { collectGuideDrafts } from "./generators/guides.server";
import { collectSpecialDrafts } from "./generators/specials.server";
import { collectRankingDrafts } from "./generators/rankings.server";
import { publishDrafts } from "./publish.server";
import { selectCycleDrafts } from "./selection";
import { publicationReviewReason } from "./policy";
import { checkEditorialDatabase } from "./database-check.server";
import { collectTicketmasterDrafts } from "./sources/ticketmaster.server";
import { editorialRuntimeConfig } from "./runtime-config.server";

export async function runEditorialCycle(
  options: { dryRun?: boolean; inspectWhilePaused?: boolean; pilot?: boolean } = {},
) {
  const startedAt = new Date().toISOString();
  const paused = editorialRuntimeConfig().paused;
  // Publishing requires an explicit switch after the draft pilot is validated.
  const draftsOnly = !!options.pilot || process.env.EDITORIAL_PUBLISH_VERIFIED !== "true";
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
  const selected = selectCycleDrafts([
    ...external,
    ...profiles,
    ...rankings,
    ...collectGuideDrafts(1),
    ...collectSpecialDrafts(1),
  ]);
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
      inserted: 0,
      warnings,
      candidates: balanced.map((d) => ({
        title: d.title,
        source: d.sourceName,
        url: d.sourceUrl,
        disposition: publicationReviewReason(d) || draftsOnly ? "review" : "publish",
        reason:
          publicationReviewReason(d) ??
          (draftsOnly ? "Piloto automático: pendiente de revisión editorial" : null),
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
  const result = await publishDrafts(balanced, { draftsOnly });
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
    draftsOnly,
    pilot: !!options.pilot,
    candidates: balanced.length,
    warnings,
    ...result,
  };
}
