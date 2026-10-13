import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdmin } from "@/lib/news-utils";
import { agendaFilters } from "./query";
import { venueSchema, sourceSchema } from "./catalog-schema";
import { bundleSchema } from "./policy";
import type { EventBundle, Coverage } from "./types";
import type { Json } from "@/integrations/supabase/types";

export const searchAgenda = createServerFn({ method: "GET" })
  .validator((d: unknown) => agendaFilters.parse(d ?? {}))
  .handler(async ({ data }) => {
    const { adminAgendaDb } = await import("./db.server");
    const db = await adminAgendaDb();
    const [result, cities, venues] = await Promise.all([
      db.rpc("agenda_search_events", { filters: data as unknown as Json }),
      db.from("agenda_cities").select("*").order("priority").order("name").limit(1000),
      db.from("agenda_venues").select("*").eq("is_verified", true).order("name").limit(2000),
    ]);
    if (result.error || cities.error || venues.error)
      throw new Error("La agenda no está disponible. Revisa instalación y permisos.");
    return {
      items: (result.data ?? []) as unknown as EventBundle[],
      cities: cities.data ?? [],
      venues: venues.data ?? [],
    };
  });
export const agendaEventBySlug = createServerFn({ method: "GET" })
  .validator((d: unknown) => z.object({ slug: z.string().max(160) }).parse(d))
  .handler(async ({ data }) => {
    const { adminAgendaDb } = await import("./db.server");
    const db = await adminAgendaDb();
    const { data: event, error } = await db
      .from("agenda_events")
      .select("*")
      .eq("slug", data.slug)
      .eq("is_published", true)
      .maybeSingle();
    if (error) throw new Error("No se pudo consultar el evento");
    if (!event) return { bundle: null, changes: [], related: [] };
    const [venue, occurrences, changes, related] = await Promise.all([
      db
        .from("agenda_venues")
        .select("*")
        .eq("id", event.venue_id)
        .eq("is_verified", true)
        .single(),
      db
        .from("agenda_occurrences")
        .select("*")
        .eq("event_id", event.id)
        .order("local_date")
        .order("local_time")
        .limit(366),
      db
        .from("agenda_changes")
        .select("*")
        .eq("event_id", event.id)
        .order("checked_at", { ascending: false })
        .limit(10),
      event.related_article_ids.length
        ? db
            .from("articles")
            .select("title,slug")
            .in("id", event.related_article_ids)
            .eq("is_published", true)
        : Promise.resolve({ data: [], error: null }),
    ]);
    if (venue.error || occurrences.error || changes.error || related.error)
      throw new Error("No se pudo consultar la ficha");
    const { data: city, error: cityError } = await db
      .from("agenda_cities")
      .select("*")
      .eq("id", venue.data.city_id)
      .single();
    if (cityError) throw new Error("Ubicación no disponible");
    return {
      bundle: {
        event,
        venue: venue.data,
        city,
        occurrences: occurrences.data ?? [],
      } as EventBundle,
      changes: changes.data ?? [],
      related: related.data ?? [],
    };
  });
export const agendaAdminData = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { adminAgendaDb } = await import("./db.server");
    const db = await adminAgendaDb();
    const [cities, venues, sources, events, checks, changes, occurrences, coverage] =
      await Promise.all([
        db.from("agenda_cities").select("*").limit(1000),
        db.from("agenda_venues").select("*").limit(3000),
        db.from("agenda_sources").select("*").limit(1000),
        db.from("agenda_events").select("*").order("updated_at", { ascending: false }).limit(1000),
        db.from("agenda_checks").select("*").order("checked_at", { ascending: false }).limit(100),
        db.from("agenda_changes").select("*").order("checked_at", { ascending: false }).limit(100),
        db
          .from("agenda_occurrences")
          .select("*")
          .gte("local_date", new Date(Date.now() - 86400000).toISOString().slice(0, 10))
          .limit(10000),
        db.rpc("agenda_coverage", {}),
      ]);
    for (const r of [cities, venues, sources, events, checks, changes, occurrences, coverage])
      if (r.error) throw new Error("Instala la agenda antes de administrarla");
    return {
      cities: cities.data ?? [],
      venues: venues.data ?? [],
      sources: sources.data ?? [],
      events: events.data ?? [],
      checks: checks.data ?? [],
      changes: changes.data ?? [],
      occurrences: occurrences.data ?? [],
      coverage: (coverage.data ?? []) as unknown as Coverage[],
    };
  });
export const saveAgendaEvent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => bundleSchema.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { adminAgendaDb } = await import("./db.server");
    const { saveEvent } = await import("./store.server");
    return saveEvent(await adminAgendaDb(), data);
  });
export const saveAgendaVenue = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => venueSchema.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    if (data.is_verified && (!data.address || !data.website))
      throw new Error("Verifica domicilio y web oficial antes de activar el recinto");
    const { adminAgendaDb } = await import("./db.server");
    const { data: row, error } = await (
      await adminAgendaDb()
    )
      .from("agenda_venues")
      .upsert(
        { ...data, verified_at: data.is_verified ? new Date().toISOString() : null },
        { onConflict: "slug" },
      )
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return row;
  });
export const saveAgendaSource = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => sourceSchema.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { publicHttpsUrl } = await import("../editorial/policy");
    if (!publicHttpsUrl(data.url)) throw new Error("Destino no permitido");
    if (data.enabled && (!data.permission_note || data.permission_note.length < 9))
      throw new Error("Documenta el acceso autorizado de la fuente");
    const { adminAgendaDb } = await import("./db.server");
    const { data: row, error } = await (
      await adminAgendaDb()
    )
      .from("agenda_sources")
      .upsert(
        {
          ...data,
          verified_at: data.enabled ? new Date().toISOString() : null,
          next_check_at: new Date().toISOString(),
        },
        { onConflict: "url" },
      )
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return row;
  });
export const runAgendaNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { runAgendaCycle } = await import("./collector.server");
    return runAgendaCycle();
  });
export const agendaEntity = createServerFn({ method: "GET" })
  .validator((d: unknown) =>
    z.object({ kind: z.enum(["city", "venue", "festival"]), slug: z.string().max(160) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { adminAgendaDb } = await import("./db.server");
    const db = await adminAgendaDb();
    if (data.kind === "city") {
      const { data: city, error } = await db
        .from("agenda_cities")
        .select("*")
        .eq("slug", data.slug)
        .maybeSingle();
      if (error) throw new Error("No se pudo consultar la ciudad");
      if (!city) return null;
      return {
        title: city.name,
        subtitle: `${city.region}, ${city.country_name}`,
        filters: { city: city.id },
        description:
          "Consulta la programación verificada de los recintos cubiertos en esta ciudad. La cobertura se amplía por fuentes oficiales.",
      };
    }
    if (data.kind === "venue") {
      const { data: venue, error } = await db
        .from("agenda_venues")
        .select("*")
        .eq("slug", data.slug)
        .eq("is_verified", true)
        .maybeSingle();
      if (error) throw new Error("No se pudo consultar el recinto");
      if (!venue) return null;
      return {
        title: venue.name,
        subtitle: venue.address ?? "Domicilio por confirmar",
        filters: { venue: venue.id },
        description: "Próximas funciones y espectáculos con datos de programación verificados.",
      };
    }
    const { data: event, error } = await db
      .from("agenda_events")
      .select("*")
      .eq("slug", data.slug)
      .eq("is_published", true)
      .maybeSingle();
    if (error) throw new Error("No se pudo consultar el festival");
    if (!event?.series_name) return null;
    return {
      title: event.series_name,
      subtitle: "Festival o temporada",
      filters: { festival: event.series_name },
      description: event.description,
    };
  });
