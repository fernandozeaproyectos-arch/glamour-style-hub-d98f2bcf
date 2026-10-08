/**
 * Especiales editoriales profundos sobre certámenes y Fashion Weeks.
 * Cada artículo desarrolla las secciones obligatorias del manual editorial:
 * qué es / por qué importa / contexto / antecedentes / impacto / qué sigue.
 */
import { PAGEANTS, FASHION_WEEKS } from "../data/evergreen";
import type { DraftArticle } from "../types";

export function collectSpecialDrafts(maxPerRun = 1): DraftArticle[] {
  const dayOfYear = Math.floor(
    (Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86_400_000,
  );
  const drafts: DraftArticle[] = [];
  const useFashion = dayOfYear % 2 === 0;
  const pool = useFashion ? FASHION_WEEKS : PAGEANTS;
  const category = useFashion ? "moda" : "certamenes";

  for (let i = 0; i < maxPerRun && i < pool.length; i++) {
    const it = pool[(dayOfYear + i) % pool.length] as
      | (typeof FASHION_WEEKS)[number]
      | (typeof PAGEANTS)[number];

    const isFW = "city" in it;
    const title = isFW
      ? `${(it as (typeof FASHION_WEEKS)[number]).city} Fashion Week: historia, peso editorial y por qué sigue marcando la moda internacional`
      : `${(it as (typeof PAGEANTS)[number]).name}: historia, palmarés y por qué importa en el mapa global de los certámenes`;

    const intro = isFW
      ? (it as (typeof FASHION_WEEKS)[number]).description
      : `${(it as (typeof PAGEANTS)[number]).description} Fue fundado en ${(it as (typeof PAGEANTS)[number]).founded} y desde entonces ha marcado generaciones enteras de candidatas y aficionados al mundo de los certámenes.`;

    const bullets = it.highlights.map((h) => `<li>${h}</li>`).join("\n");

    const sections = [
      { h: isFW ? "Qué es esta semana de la moda" : "Qué es este certamen", p: intro },
      { h: "Datos clave", p: `<ul>\n${bullets}\n</ul>` },
      { h: "Por qué importa", p: it.impact },
      { h: "Contexto editorial", p: it.context },
      { h: "Antecedentes", p: it.background },
      { h: "Qué sigue", p: it.whatsNext },
    ];

    const html = [
      `<p>${intro}</p>`,
      ...sections.slice(1).map((s) =>
        s.p.startsWith("<ul")
          ? `<h2>${s.h}</h2>\n${s.p}`
          : `<h2>${s.h}</h2>\n<p>${s.p}</p>`,
      ),
      `<p><em>Especial editorial elaborado por la redacción de GlamouryEstilo a partir de información oficial verificada. Forma parte de la serie dedicada a documentar la historia y la actualidad de los grandes certámenes y semanas de la moda que dan forma a la industria.</em></p>`,
    ].join("\n");

    drafts.push({
      type: "special",
      title,
      excerpt: intro.slice(0, 240),
      contentHtml: html,
      categorySlug: category,
      tags: [
        category,
        "Historia",
        isFW ? "Fashion Week" : "Certámenes",
        isFW
          ? (it as (typeof FASHION_WEEKS)[number]).city
          : (it as (typeof PAGEANTS)[number]).name,
      ].slice(0, 6),
      coverImageUrl: it.image,
      coverImageAlt: title,
      fingerprintInput: `propio:special:${it.slug}`,
      sourceName: "GlamouryEstilo",
      sourceUrl: "",
      sourceType: "own",
      publicationMode: "review",
      reviewReason: "Material editorial pendiente de verificación de hechos e imágenes",
    });
  }
  return drafts;
}
