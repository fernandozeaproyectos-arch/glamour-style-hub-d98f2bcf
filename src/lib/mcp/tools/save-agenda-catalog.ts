import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";
import type { AgendaDb } from "@/lib/agenda/db.server";
import { venueSchema, sourceSchema, citySchema } from "@/lib/agenda/catalog-schema";
export default defineTool({
  name: "upsert_agenda_catalog",
  title: "Actualizar directorio de agenda",
  description:
    "Registra ciudades, recintos y fuentes con permisos admin. No inventar direcciones, capacidad, permisos o coordenadas. Un recinto candidato usa is_verified:false y no permite publicar fichas. Una fuente habilitada exige condiciones de acceso documentadas. Nunca guardar claves en URLs.",
  inputSchema: {
    resource: z.enum(["city", "venue", "source"]),
    payload: z
      .string()
      .describe(
        "JSON del recurso. Usa get_agenda_directory para ids y formatos. Ciudad: id,slug,name,region,country_code,country_name,time_zone,priority. Recinto: slug,name,city_id,address,website,is_verified,aliases. Fuente: name,url,city_id,format(jsonld/rss/ticketmaster/manual),enabled,permission_note.",
      ),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  handler: async (input, ctx) => {
    if (!ctx.isAuthenticated()) throw new ToolError("No autenticado");
    const db = supabaseForUser(ctx) as unknown as AgendaDb;
    const raw = JSON.parse(input.payload);
    let result;
    if (input.resource === "city") {
      const data = citySchema.parse(raw);
      result = await db
        .from("agenda_cities")
        .upsert(data, { onConflict: "id" })
        .select("*")
        .single();
    } else if (input.resource === "venue") {
      const data = venueSchema.parse(raw);
      result = await db
        .from("agenda_venues")
        .upsert(
          { ...data, verified_at: data.is_verified ? new Date().toISOString() : null },
          { onConflict: "slug" },
        )
        .select("*")
        .single();
    } else {
      const data = sourceSchema.parse(raw);
      result = await db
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
    }
    if (result.error) throw new ToolError(result.error.message);
    return {
      content: [{ type: "text", text: JSON.stringify(result.data) }],
      structuredContent: { record: result.data },
    };
  },
});
