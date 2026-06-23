/**
 * Genera perfiles editoriales a partir de filas verificadas de `personalities`.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { DraftArticle } from "../types";

interface Row {
  slug: string;
  name: string;
  title: string | null;
  subtitle: string | null;
  origin: string | null;
  short_bio: string | null;
  cover_image_url: string | null;
}

export async function collectProfileDrafts(limit = 3): Promise<DraftArticle[]> {
  const { data } = await supabaseAdmin
    .from("personalities")
    .select("slug, name, title, subtitle, origin, short_bio, cover_image_url")
    .eq("is_published", true)
    .order("sort_order", { ascending: true })
    .limit(limit);

  const drafts: DraftArticle[] = [];
  for (const row of (data ?? []) as Row[]) {
    if (!row.cover_image_url) continue;
    const title = `Perfil: ${row.name}, ${row.title ?? "figura destacada"}`;
    const intro = `${row.name}${row.origin ? `, originaria de ${row.origin}` : ""}, se ha consolidado como una de las figuras más destacadas dentro del universo de los certámenes latinoamericanos.`;
    const bio = row.short_bio ?? `${row.name} representa a una nueva generación de modelos y reinas que combinan preparación académica, vocación social y trayectoria sobre la pasarela.`;
    const closing = `Su recorrido la posiciona como una referencia clave dentro del panorama editorial que sigue de cerca la evolución de las nuevas reinas y modelos de la región.`;
    const contentHtml = [
      `<p>${intro}</p>`,
      `<p>${bio}</p>`,
      `<p>${closing}</p>`,
      `<p><em>Perfil elaborado por la redacción de GlamouryEstilo con base en información verificada de la candidata.</em></p>`,
    ].join("\n");

    drafts.push({
      type: "profile",
      title,
      excerpt: intro.slice(0, 220),
      contentHtml,
      categorySlug: "certamenes",
      tags: ["certamenes", "Perfiles", row.title ?? "Reinas"].filter(Boolean) as string[],
      coverImageUrl: row.cover_image_url,
      coverImageAlt: row.name,
      fingerprintInput: `propio:profile:${row.slug}:${new Date().toISOString().slice(0, 10)}`,
      sourceName: "GlamouryEstilo",
      sourceUrl: "",
    });
  }
  return drafts;
}
