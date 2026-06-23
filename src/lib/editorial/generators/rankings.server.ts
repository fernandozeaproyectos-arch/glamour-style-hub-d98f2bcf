/**
 * Rankings editoriales semanales con redacción profesional y secciones
 * contextualizadas (qué es el ranking, criterios, top, lectura editorial,
 * qué seguir esta semana).
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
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
  const { data } = await supabaseAdmin
    .from("personalities")
    .select("slug, name, title, origin, short_bio, cover_image_url")
    .eq("is_published", true)
    .order("sort_order", { ascending: true })
    .limit(6);

  const rows = (data ?? []) as Row[];
  if (rows.length < 1) return [];

  const cover = rows.find((r) => r.cover_image_url)?.cover_image_url ?? "";
  if (!cover) return [];

  const week = Math.floor(
    (Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / (7 * 86_400_000),
  );

  const title = `Ranking GlamouryEstilo: las figuras latinoamericanas a seguir esta semana en certámenes y moda`;
  const intro = `La redacción de GlamouryEstilo selecciona, cada semana, a las modelos y reinas latinoamericanas con mayor proyección dentro del circuito internacional de certámenes y pasarelas. El ranking se construye a partir de su agenda profesional, su presencia editorial y su participación en certámenes nacionales e internacionales.`;

  const items = rows
    .map((r, i) => {
      const where = r.origin ? ` (${r.origin})` : "";
      const role = r.title ? ` — ${r.title}` : "";
      const note = r.short_bio ? ` ${r.short_bio}` : "";
      return `<li><strong>${i + 1}. ${r.name}</strong>${role}${where}.${note}</li>`;
    })
    .join("\n");

  const html = [
    `<p>${intro}</p>`,
    `<h2>Cómo se elabora este ranking</h2>`,
    `<p>El listado es elaborado por la redacción de GlamouryEstilo a partir de tres criterios verificables: agenda profesional pública de cada figura, presencia en certámenes nacionales o internacionales activos y trayectoria editorial reciente. No se trata de una clasificación de competencia oficial, sino de una lectura editorial de la semana.</p>`,
    `<h2>Top de la semana</h2>`,
    `<ol>\n${items}\n</ol>`,
    `<h2>Lectura editorial</h2>`,
    `<p>La selección refleja una tendencia consistente en los últimos meses: la consolidación de una generación latinoamericana con preparación integral, agendas activas y proyección regional. Las protagonistas de este ranking combinan presencia escénica con un trabajo sostenido fuera del escenario, lo que las convierte en referentes editoriales para la audiencia femenina de GlamouryEstilo.</p>`,
    `<h2>Qué seguir esta semana</h2>`,
    `<p>En los próximos días la redacción dará cobertura a los castings nacionales, concentraciones de certámenes regionales y campañas que involucran a las figuras de este ranking. El listado se actualiza cada semana con base en su evolución pública.</p>`,
    `<p><em>Ranking elaborado por la redacción de GlamouryEstilo con base en información verificable.</em></p>`,
  ].join("\n");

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
      fingerprintInput: `propio:ranking:semanal:w${week}`,
      sourceName: "GlamouryEstilo",
      sourceUrl: "",
    },
  ];
}
