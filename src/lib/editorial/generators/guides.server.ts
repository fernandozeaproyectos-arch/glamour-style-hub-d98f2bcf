/**
 * Genera guías evergreen a partir del JSON curado.
 * Se rota qué guía publicar según el día del año para evitar duplicados.
 */
import { GUIDES } from "../data/evergreen";
import type { DraftArticle } from "../types";

export function collectGuideDrafts(maxPerRun = 1): DraftArticle[] {
  const dayOfYear = Math.floor(
    (Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86_400_000,
  );
  const drafts: DraftArticle[] = [];
  for (let i = 0; i < maxPerRun && i < GUIDES.length; i++) {
    const g = GUIDES[(dayOfYear + i) % GUIDES.length];
    const sections = g.sections
      .map((s) => `<h2>${s.heading}</h2>\n<p>${s.body}</p>`)
      .join("\n");
    const html = [
      `<p>${g.intro}</p>`,
      sections,
      `<p><em>Guía editorial elaborada por GlamouryEstilo a partir de información oficial verificada.</em></p>`,
    ].join("\n");
    drafts.push({
      type: "guide",
      title: g.title,
      excerpt: g.intro.slice(0, 220),
      contentHtml: html,
      categorySlug: g.category,
      tags: g.tags,
      coverImageUrl: g.image,
      coverImageAlt: g.title,
      // Fingerprint estable por semana: una guía solo se republica si pasa una semana.
      fingerprintInput: `propio:guide:${g.slug}`,
      sourceName: "GlamouryEstilo",
      sourceUrl: "",
      sourceType: "own",
      publicationMode: "review",
      reviewReason: "Material editorial pendiente de verificación de hechos e imágenes",
    });
  }
  return drafts;
}
