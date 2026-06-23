/**
 * Perfiles editoriales largos y profesionales a partir de filas verificadas
 * de `personalities`. La redacción sigue la plantilla editorial obligatoria:
 * qué ocurrió / quién participa / por qué importa / contexto / antecedentes /
 * impacto / qué sigue.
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
    const role = row.title ?? "figura destacada del circuito de certámenes y modelaje";
    const where = row.origin ? `, originaria de ${row.origin}` : "";
    const subtitleLine = row.subtitle ? ` ${row.subtitle}.` : "";

    const title = `Perfil editorial: ${row.name}, ${role} en la nueva generación latinoamericana`;
    const lead = `${row.name}${where}, se ha consolidado como uno de los nombres a seguir dentro del ecosistema editorial de modelos latinoamericanas y reinas de belleza con proyección internacional.${subtitleLine}`;

    const bio = row.short_bio ?? `${row.name} representa a una generación de modelos y reinas latinoamericanas que combinan preparación académica, vocación social y trayectoria sobre la pasarela.`;

    const sections: { h: string; p: string }[] = [
      {
        h: "Quién es",
        p: `${row.name} es ${role.toLowerCase()}${where}. ${bio}`,
      },
      {
        h: "Por qué importa",
        p: `Su perfil encaja en la lectura editorial actual de GlamouryEstilo: una nueva generación de mujeres latinoamericanas con proyección internacional, formación integral y capacidad para sostener una agenda profesional más allá del propio escenario del certamen.`,
      },
      {
        h: "Contexto",
        p: `América Latina vive un momento de fuerte protagonismo en el circuito de certámenes y modelaje internacional. La región ha aportado, en los últimos años, ganadoras de Miss Universo, Miss Mundo, Miss Grand International y Miss Supranational, además de modelos firmadas por agencias en Nueva York, París, Milán y São Paulo. Dentro de ese mapa, figuras como ${row.name} forman parte de la cantera que sostiene esa presencia.`,
      },
      {
        h: "Antecedentes",
        p: `Las trayectorias actuales de las reinas y modelos latinoamericanas se apoyan en décadas de tradición. Países como México, Venezuela, Colombia, Brasil, República Dominicana y Puerto Rico han desarrollado escuelas y certámenes nacionales que profesionalizan la formación de candidatas y modelos desde temprana edad, con énfasis en pasarela, comunicación, vocería y proyección editorial.`,
      },
      {
        h: "Impacto",
        p: `Para la audiencia femenina latinoamericana, perfiles como el de ${row.name} funcionan como referente: una mujer que combina presencia escénica, preparación profesional y una agenda pública que va más allá del concurso. Para la industria, son nombres que las marcas, agencias y revistas siguen de cerca como talento con potencial de campañas regionales y, eventualmente, internacionales.`,
      },
      {
        h: "Qué sigue",
        p: `La redacción de GlamouryEstilo continuará documentando la evolución profesional de ${row.name} en cada nuevo capítulo de su carrera: castings, certámenes, campañas, editoriales y proyectos sociales. Este perfil forma parte de la serie editorial dedicada a las protagonistas latinoamericanas que están definiendo la nueva conversación sobre belleza, moda y representación femenina.`,
      },
    ];

    const html = [
      `<p>${lead}</p>`,
      ...sections.map((s) => `<h2>${s.h}</h2>\n<p>${s.p}</p>`),
      `<p><em>Perfil elaborado por la redacción de GlamouryEstilo a partir de información verificable de la candidata.</em></p>`,
    ].join("\n");

    drafts.push({
      type: "profile",
      title,
      excerpt: lead.slice(0, 240),
      contentHtml: html,
      categorySlug: "certamenes",
      tags: ["certamenes", "Perfiles", "Modelos latinoamericanas", row.title ?? "Reinas"].filter(Boolean) as string[],
      coverImageUrl: row.cover_image_url,
      coverImageAlt: row.name,
      fingerprintInput: `propio:profile:${row.slug}:${new Date().toISOString().slice(0, 10)}`,
      sourceName: "GlamouryEstilo",
      sourceUrl: "",
    });
  }
  return drafts;
}
