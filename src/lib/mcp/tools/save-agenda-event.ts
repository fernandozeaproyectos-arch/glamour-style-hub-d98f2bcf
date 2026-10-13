import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";
import type { AgendaDb } from "@/lib/agenda/db.server";
import { bundleSchema } from "@/lib/agenda/policy";
export default defineTool({
  name: "upsert_agenda_event",
  title: "Guardar ficha y funciones de agenda",
  description:
    "Crea o actualiza una ficha de evento con identidad estable y funciones. No publica noticias. Exige rol admin; recinto verificado para publicar. Registra cambios de fechas, precios y cancelaciones. Fuente y fechas verificadas obligatorias; nunca deducir cancelación de ausencia de entradas.",
  inputSchema: {
    payload: z
      .string()
      .describe(
        "JSON {event:{slug,identity_key,venue_id,name,category,description,status,is_published,source_url,verified_at,...},occurrences:[{source_key,local_date,local_time,time_zone,status,price_min,price_max,currency,ticket_url,source_url,verified_at,...}]}. Fechas locales sin horario usan local_time:null,start_at:null. No inventar monedas, precios, horas, URLs o permisos. image_url requiere image_alt,image_permission,image_source_url. Conserva identity_key y source_key al actualizar.",
      ),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  handler: async (input, ctx) => {
    if (!ctx.isAuthenticated()) throw new ToolError("No autenticado");
    const payload = bundleSchema.parse(JSON.parse(input.payload));
    const { saveEvent } = await import("@/lib/agenda/store.server");
    try {
      const result = await saveEvent(supabaseForUser(ctx) as unknown as AgendaDb, payload);
      return {
        content: [{ type: "text", text: JSON.stringify(result) }],
        structuredContent: result,
      };
    } catch (e) {
      throw new ToolError(e instanceof Error ? e.message : "No se guardó la ficha");
    }
  },
});
