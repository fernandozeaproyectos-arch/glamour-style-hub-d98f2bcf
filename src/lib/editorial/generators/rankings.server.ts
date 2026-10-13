/**
 * Rankings editoriales semanales con redacción profesional y secciones
 * contextualizadas (qué es el ranking, criterios, top, lectura editorial,
 * qué seguir esta semana).
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { escapeHtml } from "../policy";
import type { DraftArticle } from "../types";

interface Row {
  slug: string;
  name: string;
  title: string | null;
  origin: string | null;
  short_bio: string | null;
  cover_image_url: string | null;
}

export async function collectRankingDrafts(): Promise<DraftArticle[]> {
  const { data, error } = await supabaseAdmin
    .from("personalities")
    .select("slug, name, title, origin, short_bio, cover_image_url")
    .eq("is_published", true)
    .order("sort_order", { ascending: true })
    .limit(6);
  if (error) throw new Error("No se pudo consultar la selección editorial en Supabase");

  const rows = (data ?? []) as Row[];
  if (rows.length < 1) return [];

  const cover = rows.find((r) => r.cover_image_url)?.cover_image_url ?? "";
  if (!cover) return [];

  const title = "Selección editorial pendiente: perfiles de certámenes y moda";
  const intro = "Listado de fichas publicadas en Glamour & Estilo. Esta selección requiere revisión de fuentes y criterios editoriales; el orden de las fichas no demuestra popularidad ni proyección profesional.";

  const items = rows
    .map((r, i) => {
      const where = r.origin ? ` (${escapeHtml(r.origin)})` : "";
      const role = r.title ? ` — ${escapeHtml(r.title)}` : "";
      const note = r.short_bio ? ` ${escapeHtml(r.short_bio)}` : "";
      return `<li><strong>${i + 1}. ${escapeHtml(r.name)}</strong>${role}${where}.${note}</li>`;
    })
    .join("\n");

  const html = `<p>${intro}</p><ol>${items}</ol>`;

  return [
    {
      type: "ranking",
      title,
      excerpt: intro.slice(0, 240),
      contentHtml: html,
      categorySlug: "certamenes",
      tags: ["certamenes", "Ranking", "Modelos latinoamericanas", "Reinas"],
      coverImageUrl: cover,
      coverImageAlt: title,
      fingerprintInput: `propio:ranking:selección-editorial`,
      sourceName: "GlamouryEstilo",
      sourceUrl: "",
      sourceType: "own",
      publicationMode: "review",
      reviewReason: "Material editorial pendiente de verificación de hechos e imágenes",
    },
  ];
}
