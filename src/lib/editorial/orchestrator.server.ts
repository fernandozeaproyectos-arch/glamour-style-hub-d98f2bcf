/**
 * Orquestador del ciclo editorial.
 *
 * FOCO EDITORIAL OBLIGATORIO (90/10):
 *   · 90% de las notas por ciclo: modelos latinoamericanas y certámenes
 *     (Miss Universo, Miss Mundo, Miss Grand, Mexicana Universal, etc).
 *   · 10% de las notas por ciclo: otras categorías (belleza, moda, celebridades).
 *
 * 1. Recolecta TIPO A (externo verificado) + TIPO B (generadores propios).
 * 2. Clasifica cada draft con `isFocusDraft` y aplica la cuota 90/10.
 * 3. Publica el set ya balanceado por `publishDrafts`.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { collectExternalDrafts } from "./sources/external.server";
import { collectProfileDrafts } from "./generators/profiles.server";
import { collectGuideDrafts } from "./generators/guides.server";
import { collectSpecialDrafts } from "./generators/specials.server";
import { collectRankingDrafts } from "./generators/rankings.server";
import { publishDrafts } from "./publish.server";
import { enforceFocusQuota, isFocusDraft } from "./focus";
import type { DraftArticle } from "./types";

const MAX_PER_CYCLE = 10; // tope de publicaciones por ciclo

export async function runEditorialCycle() {
  const startedAt = new Date().toISOString();
  const { data: log } = await supabaseAdmin
    .from("ingestion_logs")
    .insert({ status: "running" })
    .select("id")
    .single();
  const logId = log?.id;

  // Recolecta todo el universo de candidatos en paralelo.
  const [external, profiles, rankings] = await Promise.all([
    collectExternalDrafts(),
    collectProfileDrafts(3),
    collectRankingDrafts(),
  ]);
  const guides = collectGuideDrafts(1);
  const specials = collectSpecialDrafts(1);

  // Prioridad dentro de FOCO: externo-foco → perfiles → rankings → especiales-foco.
  // Prioridad dentro de OTROS: externo-otros → guías → especiales-otros.
  const externalFocus = external.filter(isFocusDraft);
  const externalOther = external.filter((d) => !isFocusDraft(d));
  const specialsFocus = specials.filter(isFocusDraft);
  const specialsOther = specials.filter((d) => !isFocusDraft(d));

  const ordered: DraftArticle[] = [
    ...externalFocus,
    ...profiles,
    ...rankings,
    ...specialsFocus,
    ...externalOther,
    ...guides,
    ...specialsOther,
  ];

  // Aplica cuota 90/10 antes de publicar.
  const balanced = enforceFocusQuota(ordered, MAX_PER_CYCLE);

  const result = await publishDrafts(balanced);

  if (logId) {
    await supabaseAdmin
      .from("ingestion_logs")
      .update({
        finished_at: new Date().toISOString(),
        status: result.inserted > 0 ? "completed" : "failed",
        items_fetched: external.length,
        items_inserted: result.inserted,
        items_skipped: result.skipped,
        error_message: result.reasons.length ? result.reasons.slice(0, 6).join(" | ") : null,
      })
      .eq("id", logId);
  }

  return {
    startedAt,
    finishedAt: new Date().toISOString(),
    externalFetched: external.length,
    candidates: balanced.length,
    focusCandidates: balanced.filter(isFocusDraft).length,
    inserted: result.inserted,
    skipped: result.skipped,
    reasons: result.reasons.slice(0, 12),
  };
}
