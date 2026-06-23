/**
 * Orquestador del ciclo editorial.
 *
 * 1. Intenta TIPO A (contenido externo verificado).
 * 2. Si quedaron categorías con poco contenido en la última hora, activa
 *    los generadores TIPO B (perfiles, rankings, guías, especiales) para
 *    garantizar continuidad editorial.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { collectExternalDrafts } from "./sources/external.server";
import { collectProfileDrafts } from "./generators/profiles.server";
import { collectGuideDrafts } from "./generators/guides.server";
import { collectSpecialDrafts } from "./generators/specials.server";
import { collectRankingDrafts } from "./generators/rankings.server";
import { publishDrafts } from "./publish.server";
import type { DraftArticle } from "./types";

const MIN_PER_HOUR = 2; // mínimo de artículos nuevos por ciclo para no quedar vacíos

export async function runEditorialCycle() {
  const startedAt = new Date().toISOString();
  const { data: log } = await supabaseAdmin
    .from("ingestion_logs")
    .insert({ status: "running" })
    .select("id")
    .single();
  const logId = log?.id;

  const allReasons: string[] = [];
  let totalInserted = 0;
  let totalSkipped = 0;

  // FASE A — externo
  const external = await collectExternalDrafts();
  const aResult = await publishDrafts(external);
  totalInserted += aResult.inserted;
  totalSkipped += aResult.skipped;
  allReasons.push(...aResult.reasons.map((r) => `A:${r}`));

  // FASE B — propio si el ciclo se queda corto
  if (totalInserted < MIN_PER_HOUR) {
    const generated: DraftArticle[] = [
      ...(await collectProfileDrafts(2)),
      ...(await collectRankingDrafts()),
      ...collectGuideDrafts(1),
      ...collectSpecialDrafts(1),
    ];
    const bResult = await publishDrafts(generated);
    totalInserted += bResult.inserted;
    totalSkipped += bResult.skipped;
    allReasons.push(...bResult.reasons.map((r) => `B:${r}`));
  }

  if (logId) {
    await supabaseAdmin
      .from("ingestion_logs")
      .update({
        finished_at: new Date().toISOString(),
        status: totalInserted > 0 ? "completed" : "failed",
        items_fetched: external.length,
        items_inserted: totalInserted,
        items_skipped: totalSkipped,
        error_message: allReasons.length ? allReasons.slice(0, 6).join(" | ") : null,
      })
      .eq("id", logId);
  }

  return {
    startedAt,
    finishedAt: new Date().toISOString(),
    externalFetched: external.length,
    inserted: totalInserted,
    skipped: totalSkipped,
    reasons: allReasons.slice(0, 12),
  };
}
