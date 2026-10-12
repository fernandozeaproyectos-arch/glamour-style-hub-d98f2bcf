import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { bogotaDayRange, EDITORIAL_DAILY_LIMIT, EDITORIAL_TIME_ZONE } from "../editorial-policy";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "list_recent_articles",
  title: "Listar artículos recientes",
  description:
    "Lista los artículos más recientes de Glamour & Estilo (id, slug, título, categoría, estado de publicación y portada). Útil antes de actualizar o para evitar duplicados.",
  inputSchema: {
    limit: z
      .number()
      .int()
      .min(1)
      .max(100)
      .optional()
      .describe("Cantidad de artículos a devolver (1-100, por defecto 10)."),
    offset: z
      .number()
      .int()
      .min(0)
      .max(10000)
      .optional()
      .describe("Desplazamiento para consultar antecedentes más antiguos."),
    query: z
      .string()
      .trim()
      .min(2)
      .max(100)
      .optional()
      .describe(
        "Nombre de artista, programa o acontecimiento para buscar en titulares históricos.",
      ),
    category_slug: z
      .string()
      .optional()
      .describe(
        "Filtrar por categoría: certamenes, moda, belleza, celebridades, glamour, turismo, gastronomia.",
      ),
  },
  annotations: { readOnlyHint: true, openWorldHint: false },
  handler: async ({ limit, offset, category_slug, query: search }, ctx) => {
    if (!ctx.isAuthenticated()) throw new ToolError("No autenticado.");
    const supabase = supabaseForUser(ctx);
    let query = supabase
      .from("articles")
      .select(
        "id, slug, title, excerpt, category_slug, is_published, published_at, cover_image_url, author, tags, source_url, fingerprint",
      )
      .order("published_at", { ascending: false })
      .order("id", { ascending: false })
      .range(offset ?? 0, (offset ?? 0) + (limit ?? 10) - 1);
    if (category_slug) query = query.eq("category_slug", category_slug);
    if (search) query = query.ilike("title", `%${search.replace(/[%_\\]/g, " ")}%`);
    const { data, error } = await query;
    if (error) throw new ToolError(error.message);
    const day = bogotaDayRange();
    const { count, error: countError } = await supabase
      .from("articles")
      .select("id", { count: "exact", head: true })
      .eq("is_published", true)
      .gte("published_at", day.start)
      .lt("published_at", day.end);
    if (countError) throw new ToolError(countError.message);
    return {
      content: [{ type: "text", text: JSON.stringify(data ?? [], null, 2) }],
      structuredContent: {
        items: data ?? [],
        offset: offset ?? 0,
        published_today: count ?? 0,
        daily_limit: EDITORIAL_DAILY_LIMIT,
        time_zone: EDITORIAL_TIME_ZONE,
      },
    };
  },
});
