import { prepareCover, coverCredit } from "@/lib/covers/prepare.server";
import type { CoverDb } from "@/lib/covers/db.server";
import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";
import { CATEGORY_SLUGS, stripHtml, toContentHtml } from "@/lib/news-utils";
import type { Database } from "@/integrations/supabase/types";

type ArticleUpdate = Database["public"]["Tables"]["articles"]["Update"];

export default defineTool({
  name: "update_article",
  title: "Actualizar artículo",
  description:
    "Actualiza campos de un artículo existente de Glamour & Estilo (título, bajada, cuerpo, categoría, portada, etiquetas, autor o estado de publicación). Identifícalo por id o slug.",
  inputSchema: {
    id: z.string().optional().describe("UUID del artículo."),
    slug: z.string().optional().describe("Slug del artículo (alternativa al id)."),
    title: z.string().optional(),
    excerpt: z.string().optional(),
    content: z.string().optional().describe("Nuevo cuerpo en HTML o texto con párrafos."),
    category_slug: z.string().optional(),
    cover_image_url: z.string().optional(),
    cover_image_alt: z.string().optional(),
    cover_source_url: z.string().url().optional(),
    cover_credit: z.string().optional(),
    cover_license: z.string().optional(),
    cover_license_url: z.string().url().optional(),
    cover_permission: z.string().optional(),
    tags: z.array(z.string()).optional(),
    author: z.string().optional(),
    is_published: z.boolean().optional(),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  handler: async (input, ctx) => {
    if (!ctx.isAuthenticated()) throw new ToolError("No autenticado.");
    if (!input.id && !input.slug) throw new ToolError("Indica id o slug del artículo.");
    if (
      input.category_slug &&
      !(CATEGORY_SLUGS as readonly string[]).includes(input.category_slug)
    ) {
      throw new ToolError(`Categoría inválida. Usa una de: ${CATEGORY_SLUGS.join(", ")}`);
    }

    const patch: ArticleUpdate = {};
    if (input.title) patch.title = input.title.trim();
    if (input.excerpt) patch.excerpt = input.excerpt.trim();
    if (input.category_slug) patch.category_slug = input.category_slug;
    if (input.cover_image_url) patch.cover_image_url = input.cover_image_url.trim();
    if (input.cover_image_alt) patch.cover_image_alt = input.cover_image_alt.trim();
    if (input.tags) patch.tags = input.tags.slice(0, 6);
    if (input.author) patch.author = input.author.trim();
    if (typeof input.is_published === "boolean") patch.is_published = input.is_published;
    if (input.content) {
      const contentHtml = toContentHtml(input.content);
      const plain = stripHtml(contentHtml);
      if (plain.length < 400)
        throw new ToolError("El cuerpo es demasiado corto: mínimo 400 caracteres de texto real.");
      patch.content = contentHtml;
      const words = plain.split(/\s+/).filter(Boolean).length;
      patch.reading_minutes = Math.max(2, Math.round(words / 220));
    }
    if (Object.keys(patch).length === 0) throw new ToolError("No hay campos que actualizar.");

    const supabase = supabaseForUser(ctx);

    if (input.cover_image_url || input.is_published === true) {
      let lookup = supabase.from("articles").select("cover_image_url, cover_image_alt, content");
      lookup = input.id ? lookup.eq("id", input.id) : lookup.eq("slug", input.slug!);
      const original = await lookup.single();
      if (original.error) throw new ToolError(original.error.message);
      const raw = input.cover_image_url ?? original.data.cover_image_url;
      if (!raw) throw new ToolError("La publicación necesita una fotografía comprobada.");
      try {
        const cover = await prepareCover(supabase as unknown as CoverDb, raw, {
          alt: input.cover_image_alt ?? original.data.cover_image_alt ?? "Fotografía de archivo",
          sourceUrl: input.cover_source_url,
          credit: input.cover_credit,
          license: input.cover_license,
          licenseUrl: input.cover_license_url,
          permission: input.cover_permission,
        });
        patch.cover_image_url = cover.url;
        const body = patch.content ?? original.data.content ?? "";
        if (!body.includes(cover.asset.source_url))
          patch.content = body + "\n" + coverCredit(cover.asset);
      } catch (error) {
        throw new ToolError(error instanceof Error ? error.message : "Portada no comprobada");
      }
    }
    let query = supabase.from("articles").update(patch);
    query = input.id ? query.eq("id", input.id) : query.eq("slug", input.slug!);
    const { data, error } = await query.select("id, slug, title, is_published").single();
    if (error) throw new ToolError(error.message);

    return {
      content: [
        {
          type: "text",
          text: `Actualizado: ${data.title}\nhttps://glamouryestilo.com/articulo/${data.slug}`,
        },
      ],
      structuredContent: { article: data },
    };
  },
});
