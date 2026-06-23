/**
 * Rankings de modelos / candidatas a partir de filas verificadas de
 * `personalities`. Se publica un ranking por semana.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { DraftArticle } from "../types";

interface Row {
  slug: string;
  name: string;
  title: string | null;
  origin: string | null;
  cover_image_url: string | null;
}

export async function collectRankingDrafts(): Promise<DraftArticle[]> {
  const { data } = await supabaseAdmin
    .from("personalities")
    .select("slug, name, title, origin, cover_image_url")
    .eq("is_published", true)
    .order("sort_order", { ascending: true })
    .limit(5);

  const rows = (data ?? []) as Row[];
  if (rows.length < 1) return [];

  const cover = rows.find((r) => r.cover_image_url)?.cover_image_url ?? "";
  if (!cover) return [];

  const week = Math.floor(
    (Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / (7 * 86_400_000),
  );
  const title = `Ranking GlamouryEstilo: las figuras latinoamericanas a seguir esta semana`;
  const intro = `La redacción de GlamouryEstilo selecciona, cada semana, a las modelos y reinas latinoamericanas con mayor proyección dentro del circuito internacional de certámenes y pasarelas.`;

  const items = rows
    .map((r, i) => {
      const where = r.origin ? ` (${r.origin})` : "";
      const role = r.title ? ` — ${r.title}` : "";
      return `<li><strong>${i + 1}. ${r.name}</strong>${role}${where}.</li>`;
    })
    .join("\n");

  const html = [
    `<p>${intro}</p>`,
    `<h2>Top de la semana</h2>`,
    `<ol>\n${items}\n</ol>`,
    `<p>El ranking se actualiza cada semana con base en la proyección internacional de cada figura, su agenda profesional y los certámenes en los que participa.</p>`,
  ].join("\n");

  return [
    {
      type: "ranking",
      title,
      excerpt: intro.slice(0, 220),
      contentHtml: html,
      categorySlug: "certamenes",
      tags: ["certamenes", "Ranking", "Modelos latinoamericanas"],
      coverImageUrl: cover,
      coverImageAlt: title,
      fingerprintInput: `propio:ranking:semanal:w${week}`,
      sourceName: "GlamouryEstilo",
      sourceUrl: "",
    },
  ];
}
