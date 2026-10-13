import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "get_article",
  title: "Consultar artículo completo",
  description:
    "Recupera el cuerpo, fuentes y atribuciones de un artículo por UUID. Respeta los permisos del usuario autenticado.",
  inputSchema: { id: z.string().uuid().describe("UUID del artículo.") },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ id }, ctx) => {
    if (!ctx.isAuthenticated()) throw new ToolError("No autenticado.");
    const { data, error } = await supabaseForUser(ctx)
      .from("articles")
      .select(
        "id, slug, title, excerpt, content, category_slug, is_published, published_at, cover_image_url, cover_image_alt, source_name, source_url, author, tags, fingerprint",
      )
      .eq("id", id)
      .maybeSingle();
    if (error) throw new ToolError(error.message);
    if (!data) throw new ToolError("Artículo no encontrado o sin permiso de lectura.");
    return {
      content: [{ type: "text", text: JSON.stringify(data) }],
      structuredContent: { article: data },
    };
  },
});
