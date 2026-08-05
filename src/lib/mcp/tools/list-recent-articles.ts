import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "list_recent_articles",
  title: "Listar artículos recientes",
  description:
    "Lista los artículos más recientes de Glamour & Estilo (id, slug, título, categoría, estado de publicación y portada). Útil antes de actualizar o para evitar duplicados.",
  inputSchema: {
    limit: z.number().int().min(1).max(50).optional().describe("Cantidad de artículos a devolver (1-50, por defecto 10)."),
    category_slug: z
      .string()
      .optional()
      .describe("Filtrar por categoría: certamenes, moda, belleza, celebridades, glamour, turismo, gastronomia."),
  },
  annotations: { readOnlyHint: true, openWorldHint: false },
  handler: async ({ limit, category_slug }, ctx) => {
    if (!ctx.isAuthenticated()) throw new ToolError("No autenticado.");
    const supabase = supabaseForUser(ctx);
    let query = supabase
      .from("articles")
      .select("id, slug, title, excerpt, category_slug, is_published, published_at, cover_image_url, author, tags")
      .order("published_at", { ascending: false })
      .limit(limit ?? 10);
    if (category_slug) query = query.eq("category_slug", category_slug);
    const { data, error } = await query;
    if (error) throw new ToolError(error.message);
    return {
      content: [{ type: "text", text: JSON.stringify(data ?? [], null, 2) }],
      structuredContent: { items: data ?? [] },
    };
  },
});
