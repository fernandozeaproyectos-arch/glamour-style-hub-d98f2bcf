import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";
import type { AgendaDb } from "@/lib/agenda/db.server";
import { agendaFilters } from "@/lib/agenda/query";
import type { Json } from "@/integrations/supabase/types";
export default defineTool({
  name: "list_agenda",
  title: "Consultar agenda de espectáculos",
  description:
    "Consulta fichas públicas de eventos por país, ciudad, recinto, fechas y artista. La agenda es independiente de las noticias.",
  inputSchema: {
    filters: z
      .string()
      .optional()
      .describe(
        "JSON de filtros: q,country,city,venue,category,from,to,page. Devuelve hasta 25 eventos y sus funciones.",
      ),
  },
  annotations: { readOnlyHint: true, openWorldHint: false },
  handler: async (input, ctx) => {
    if (!ctx.isAuthenticated()) throw new ToolError("No autenticado");
    const filters = agendaFilters.parse(input.filters ? JSON.parse(input.filters) : {});
    const db = supabaseForUser(ctx) as unknown as AgendaDb;
    const { data, error } = await db.rpc("agenda_search_events", {
      filters: filters as unknown as Json,
    });
    if (error) throw new ToolError(error.message);
    return {
      content: [{ type: "text", text: JSON.stringify(data ?? []) }],
      structuredContent: { items: data ?? [] },
    };
  },
});
