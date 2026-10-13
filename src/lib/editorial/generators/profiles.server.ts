/**
 * Perfiles editoriales largos y profesionales a partir de filas verificadas
 * de `personalities`. La redacción sigue la plantilla editorial obligatoria:
 * qué ocurrió / quién participa / por qué importa / contexto / antecedentes /
 * impacto / qué sigue.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { escapeHtml } from "../policy";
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
  const { data, error } = await supabaseAdmin
    .from("personalities")
    .select("slug, name, title, subtitle, origin, short_bio, cover_image_url")
    .eq("is_published", true)
    .order("sort_order", { ascending: true })
    .limit(limit);
  if (error) throw new Error("No se pudieron consultar los perfiles editoriales en Supabase");

  const drafts: DraftArticle[] = [];
  for (const row of (data ?? []) as Row[]) {
    if (!row.cover_image_url) continue;
    const title = `Perfil: ${row.name}`;
    const facts = [row.title, row.subtitle, row.origin ? `Origen: ${row.origin}` : null, row.short_bio].filter(Boolean) as string[];
    const lead = facts[0] ?? row.name;
    const html = facts.map((fact) => `<p>${escapeHtml(fact)}</p>`).join("\n");

    drafts.push({
      type: "profile",
      title,
      excerpt: lead.slice(0, 240),
      contentHtml: html,
      categorySlug: "certamenes",
      tags: ["certamenes", "Perfiles", "Modelos latinoamericanas", row.title ?? "Reinas"].filter(Boolean) as string[],
      coverImageUrl: row.cover_image_url,
      coverImageAlt: row.name,
      fingerprintInput: `propio:profile:${row.slug}`,
      sourceName: "GlamouryEstilo",
      sourceUrl: "",
      sourceType: "own",
      publicationMode: "review",
      reviewReason: "Perfil pendiente de fuentes y revisión editorial",
    });
  }
  return drafts;
}
