import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";
import type { AgendaDb } from "@/lib/agenda/db.server";
export default defineTool({
  name: "get_agenda_directory",
  title: "Directorio y fuentes de agenda",
  description:
    "Consulta ciudades, recintos candidatos/verificados y fuentes autorizadas. Necesita permisos de administrador para fuentes. Los candidatos no prueban cobertura completa.",
  inputSchema: {
    country: z
      .string()
      .regex(/^[A-Z]{2}$/)
      .optional(),
    city_id: z.string().max(160).optional(),
  },
  annotations: { readOnlyHint: true, openWorldHint: false },
  handler: async (input, ctx) => {
    if (!ctx.isAuthenticated()) throw new ToolError("No autenticado");
    const db = supabaseForUser(ctx) as unknown as AgendaDb;
    let q = db.from("agenda_cities").select("*").order("priority").limit(1000);
    if (input.country) q = q.eq("country_code", input.country);
    const cities = await q;
    if (cities.error) throw new ToolError(cities.error.message);
    const ids = input.city_id ? [input.city_id] : (cities.data ?? []).map((c) => c.id);
    const [venues, sources] = await Promise.all([
      db.from("agenda_venues").select("*").in("city_id", ids).limit(3000),
      db.from("agenda_sources").select("*").limit(1000),
    ]);
    if (venues.error || sources.error) throw new ToolError("Directorio no accesible");
    const result = {
      cities: cities.data ?? [],
      venues: venues.data ?? [],
      sources: sources.data ?? [],
    };
    return { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result };
  },
});
