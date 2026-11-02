import type { AgendaDb } from "./db.server";
import { targetsFromEvents, type CoverageTargets } from "./targets";
/** Read every page; never turn the PostgREST 1,000-row limit into false city deficits. */
export async function getAgendaTargets(db: AgendaDb): Promise<CoverageTargets> {
  const rows: Array<{
    id: string;
    country: string | null;
    city: string | null;
    venue?: string | null;
  }> = [];
  const now = new Date().toISOString();
  for (let offset = 0; offset < 20000; offset += 1000) {
    const r = await db
      .from("ge_events")
      .select("id,country,city,venue")
      .eq("agenda_status" as never, "scheduled")
      .not("agenda_source_id", "is", null)
      .not("image_url", "is", null)
      .or(`agenda_visible_until.gte.${now},and(agenda_visible_until.is.null,starts_at.gte.${now})`)
      .order("id", { ascending: true })
      .range(offset, offset + 999);
    if (r.error) return { available: false, cities: [], errors: [`coverage-read-${r.error.code}`] };
    rows.push(...(r.data || []));
    if ((r.data?.length || 0) < 1000) return targetsFromEvents(rows);
  }
  return { available: false, cities: [], errors: ["coverage-snapshot-limit"] };
}
