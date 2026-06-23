/**
 * Genera especiales sobre la historia y evolución de los certámenes y
 * fashion weeks a partir del JSON curado.
 */
import { PAGEANTS, FASHION_WEEKS } from "../data/evergreen";
import type { DraftArticle } from "../types";

export function collectSpecialDrafts(maxPerRun = 1): DraftArticle[] {
  const dayOfYear = Math.floor(
    (Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86_400_000,
  );
  // Alterna día par/impar entre certámenes y fashion weeks.
  const drafts: DraftArticle[] = [];
  const useFashion = dayOfYear % 2 === 0;
  const pool = useFashion ? FASHION_WEEKS : PAGEANTS;
  const category = useFashion ? "moda" : "certamenes";

  for (let i = 0; i < maxPerRun && i < pool.length; i++) {
    const it = pool[(dayOfYear + i) % pool.length];
    const title = useFashion
      ? `${(it as { city: string }).city} Fashion Week: historia y peso en el calendario internacional`
      : `${(it as { name: string }).name}: historia, palmarés y por qué importa`;

    const bullets = it.highlights.map((h) => `<li>${h}</li>`).join("\n");
    const subtitle = useFashion
      ? `<p>${it.description}</p>`
      : `<p>${it.description} Fue fundado en ${(it as { founded: number }).founded} y desde entonces ha marcado generaciones enteras de candidatas y aficionados al mundo de los certámenes.</p>`;

    const html = [
      subtitle,
      `<h2>Datos clave</h2>`,
      `<ul>\n${bullets}\n</ul>`,
      `<p>Este especial forma parte de la serie editorial de GlamouryEstilo dedicada a documentar la historia y la actualidad de los grandes certámenes y semanas de la moda que dan forma a la industria.</p>`,
    ].join("\n");

    drafts.push({
      type: "special",
      title,
      excerpt: it.description.slice(0, 220),
      contentHtml: html,
      categorySlug: category,
      tags: [category, "Historia", useFashion ? "Fashion Week" : "Certámenes"],
      coverImageUrl: it.image,
      coverImageAlt: title,
      fingerprintInput: `propio:special:${it.slug}:w${Math.floor(dayOfYear / 7)}`,
      sourceName: "GlamouryEstilo",
      sourceUrl: "",
    });
  }
  return drafts;
}
