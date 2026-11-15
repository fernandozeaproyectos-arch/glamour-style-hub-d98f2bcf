import { reconcileMetroCoverage } from "./coverage-metro";
import { createServerFn } from "@tanstack/react-start";
import { requireAdmin } from "../auth.server";
import { agendaDb } from "./db.server";
import { publicUrl } from "./transport.server";
import { getAgendaTargets } from "./targets.server";
export const getAgendaCoverage = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdmin();
  const db = await agendaDb();
  const [sources, venues, reviews, runs, schedule, details, targets] = await Promise.all([
    db
      .from("ge_agenda_sources")
      .select(
        "id,name,url,country,city,venue,enabled,last_checked_at,last_success_at,last_error,next_check_at,last_candidates",
      )
      .order("country")
      .order("name"),
    db.from("ge_agenda_venues").select("country,country_name,city,status").limit(5000),
    db.from("ge_agenda_reviews").select("reason", { count: "exact", head: true }),
    db.from("ge_agenda_runs").select("*").order("started_at", { ascending: false }).limit(5),
    db.rpc("ge_agenda_schedule_status", {}),
    db.rpc("ge_agenda_coverage_status", {}),
    getAgendaTargets(db),
  ]);
  const error = sources.error || venues.error || reviews.error || runs.error || schedule.error;
  if (error) {
    if (["42P01", "PGRST205"].includes(error.code)) return { installed: false as const };
    throw new Error(`No se pudo consultar la cobertura: ${error.code}`);
  }
  const countries = new Map<
    string,
    {
      country: string;
      name: string;
      cities: Set<string>;
      venues: number;
      verified: number;
      inactive: number;
    }
  >();
  for (const v of venues.data || []) {
    let r = countries.get(v.country);
    if (!r) {
      r = {
        country: v.country,
        name: v.country_name,
        cities: new Set(),
        venues: 0,
        verified: 0,
        inactive: 0,
      };
      countries.set(v.country, r);
    }
    r.cities.add(v.city);
    r.venues++;
    if (v.status === "verified") r.verified++;
    if (v.status === "inactive") r.inactive++;
  }
  return {
    installed: true as const,
    schedule: schedule.data as { jobs: number; active: boolean; schedule: string | null },
    sources: sources.data || [],
    targets,
    countries: [...countries.values()].map((c) => ({ ...c, cities: c.cities.size })),
    venueCoverage: reconcileMetroCoverage(
      Array.isArray(details.data)
        ? (details.data as Array<{
            id: string;
            country: string;
            country_name: string;
            city: string;
            name: string;
            status: string;
            discovery_state: string;
            discovery_error: string | null;
            discovery_checked_at: string | null;
            website: string | null;
            source_enabled: boolean | null;
            source_last_error: string | null;
            events: number;
          }>)
        : [],
      targets,
    ),
    discoveryInstalled: !details.error,
    reviewCount: reviews.count || 0,
    runs: (runs.data || []).map((r) => ({
      id: r.id,
      started_at: r.started_at,
      status: r.status,
      report: r.report as {
        created?: number;
        updated?: number;
        detected?: number;
        review?: number;
        reviewReasons?: Record<string, number>;
        reviewWaiting?: number;
        errors?: string[];
        covers?: { checked: number; repaired: number; review: number; errors: string[] };
        discovery?: {
          installed: boolean;
          checked: number;
          linked: number;
          review: number;
          requeued?: number;
        };
        recoveredSources?: Array<{ name: string; previousUrl: string; status: number }>;
        catalog?: { added: number; errors: string[] };
      },
    })),
  };
});
export const saveAgendaSource = createServerFn({ method: "POST" })
  .inputValidator((form: FormData) => form)
  .handler(async ({ data: form }) => {
    await requireAdmin();
    const url = publicUrl(String(form.get("url") || "")).href;
    const name = String(form.get("name") || "")
      .trim()
      .slice(0, 180);
    const country = String(form.get("country") || "")
      .trim()
      .toUpperCase();
    const timezone = String(form.get("timezone") || "").trim();
    new Intl.DateTimeFormat("es", { timeZone: timezone }).format(new Date());
    if (!name || !/^([A-Z]{2})$/.test(country))
      throw new Error("Indica nombre, país ISO y zona horaria válidos");
    const db = await agendaDb();
    const { error } = await db.from("ge_agenda_sources").upsert(
      {
        name,
        url,
        country,
        city: String(form.get("city") || "").trim() || null,
        venue: String(form.get("venue") || "").trim() || null,
        timezone,
        format: "auto",
        enabled: true,
        next_check_at: new Date().toISOString(),
      },
      { onConflict: "url" },
    );
    if (error) throw new Error(`No se pudo guardar la fuente: ${error.code}`);
    return { ok: true };
  });
export const toggleAgendaSource = createServerFn({ method: "POST" })
  .inputValidator((form: FormData) => form)
  .handler(async ({ data: form }) => {
    await requireAdmin();
    const db = await agendaDb();
    const { error } = await db
      .from("ge_agenda_sources")
      .update({ enabled: form.get("enabled") === "true", next_check_at: new Date().toISOString() })
      .eq("id", String(form.get("id")));
    if (error) throw new Error(`No se pudo cambiar la fuente: ${error.code}`);
    return { ok: true };
  });
