import { prepareCover, coverCredit } from "@/lib/covers/prepare.server";
import type { CoverDb } from "@/lib/covers/db.server";
import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";
import { normalizeStoryKey } from "../editorial-policy";
import { CATEGORY_SLUGS, sha1, slugify, stripHtml, toContentHtml } from "@/lib/news-utils";

export default defineTool({
  name: "publish_article",
  title: "Publicar artículo",
  description:
    "Crea y publica un artículo en Glamour & Estilo. Requiere portada real y única, cuerpo de 3 a 6 párrafos y categoría válida. Respeta la guía editorial (usa get_brand_guidelines antes).",
  inputSchema: {
    title: z
      .string()
      .trim()
      .min(8)
      .max(200)
      .describe("Título del artículo (8-200 caracteres, español)."),
    excerpt: z.string().trim().min(20).max(300).describe("Bajada/resumen (20-300 caracteres)."),
    content: z
      .string()
      .describe(
        "Cuerpo en HTML (<p>, <h2>, <blockquote>) o texto con párrafos separados por línea en blanco.",
      ),
    category_slug: z
      .string()
      .describe(
        "Categoría: certamenes, moda, belleza, celebridades, glamour, turismo o gastronomia.",
      ),
    cover_image_url: z.string().describe("URL absoluta https de la imagen de portada real."),
    cover_image_alt: z
      .string()
      .describe("Texto alternativo descriptivo en español (4-160 caracteres)."),
    cover_source_url: z
      .string()
      .url()
      .optional()
      .describe("Ficha original y evidencia de procedencia; Commons se consulta automáticamente."),
    cover_credit: z.string().optional(),
    cover_license: z.string().optional(),
    cover_license_url: z.string().url().optional(),
    cover_permission: z
      .string()
      .optional()
      .describe("Permiso documentado de reutilización para imágenes fuera de Commons."),
    source_url: z
      .string()
      .url()
      .startsWith("https://")
      .optional()
      .describe("URL de la fuente primaria comprobada."),
    story_key: z
      .string()
      .trim()
      .min(8)
      .max(240)
      .optional()
      .describe(
        "Identidad estable: protagonista|fecha o edición|hecho concreto. No uses el titular; conserva la misma clave para el mismo hecho.",
      ),
    article_type: z
      .enum(["external", "profile", "ranking", "guide", "special"])
      .optional()
      .describe("guide para guías; external para noticias basadas en fuentes verificadas."),
    tags: z.array(z.string()).optional().describe("Hasta 6 etiquetas en español, minúsculas."),
    author: z.string().optional().describe("Autor; por defecto 'Redacción Glamour & Estilo'."),
    is_published: z.boolean().optional().describe("Publicar de inmediato (true por defecto)."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  handler: async (input, ctx) => {
    if (!ctx.isAuthenticated()) throw new ToolError("No autenticado.");
    if (!(CATEGORY_SLUGS as readonly string[]).includes(input.category_slug)) {
      throw new ToolError(`Categoría inválida. Usa una de: ${CATEGORY_SLUGS.join(", ")}`);
    }
    if (!/^https?:\/\//i.test(input.cover_image_url) && !input.cover_image_url.startsWith("/")) {
      throw new ToolError("cover_image_url debe ser una URL https válida.");
    }

    const supabase = supabaseForUser(ctx);
    let contentHtml = toContentHtml(input.content);
    const plain = stripHtml(contentHtml);
    if (plain.length < 400)
      throw new ToolError("El cuerpo es demasiado corto: mínimo 400 caracteres de texto real.");
    const wordCount = plain.split(/\s+/).filter(Boolean).length;
    const readingMinutes = Math.max(2, Math.round(wordCount / 220));
    const identity = input.story_key ? normalizeStoryKey(input.story_key) : undefined;
    if (identity && identity.length < 8)
      throw new ToolError("La identidad del acontecimiento es insuficiente.");
    const fp = await sha1(
      identity ? `mcp-story:${identity}` : `mcp:${input.title}:${plain.slice(0, 300)}`,
    );
    const { data: existing, error: lookupError } = await supabase
      .from("articles")
      .select("id, slug, title, is_published")
      .eq("fingerprint", fp)
      .maybeSingle();
    if (lookupError) throw new ToolError(lookupError.message);
    if (existing)
      return {
        content: [{ type: "text", text: `Ya existe este acontecimiento: ${existing.title}` }],
        structuredContent: {
          article: existing,
          url: `https://glamouryestilo.com/articulo/${existing.slug}`,
          created: false,
        },
      };
    const slug = `${slugify(input.title)}-${fp.slice(0, 6)}`;
    let cover;
    try {
      cover = await prepareCover(supabase as unknown as CoverDb, input.cover_image_url, {
        alt: input.cover_image_alt,
        sourceUrl: input.cover_source_url,
        credit: input.cover_credit,
        license: input.cover_license,
        licenseUrl: input.cover_license_url,
        permission: input.cover_permission,
      });
    } catch (error) {
      throw new ToolError(error instanceof Error ? error.message : "Portada no comprobada");
    }
    if (!contentHtml.includes(cover.asset.source_url))
      contentHtml += "\n" + coverCredit(cover.asset);

    const { data, error } = await supabase
      .from("articles")
      .insert({
        slug,
        title: input.title.trim(),
        excerpt: input.excerpt.trim(),
        content: contentHtml,
        cover_image_url: cover.url,
        cover_image_alt: input.cover_image_alt.trim(),
        category_slug: input.category_slug,
        source_name: "Glamour & Estilo",
        source_url: input.source_url ?? "",
        author: input.author?.trim() || "Redacción Glamour & Estilo",
        tags: (input.tags ?? []).slice(0, 6),
        reading_minutes: readingMinutes,
        fingerprint: fp,
        article_type: input.article_type ?? "special",
        publication_mode: input.is_published === false ? "review" : "original",
        review_status: input.is_published === false ? "pending" : "published",
        is_published: input.is_published ?? true,
        published_at: new Date().toISOString(),
      })
      .select("id, slug, title, is_published")
      .single();
    if (error) throw new ToolError(error.message);

    const url = `https://glamouryestilo.com/articulo/${data.slug}`;
    return {
      content: [
        {
          type: "text",
          text: `${data.is_published ? "Publicado" : "Borrador guardado"}: ${data.title}\n${url}`,
        },
      ],
      structuredContent: { article: data, url, created: true },
    };
  },
});
