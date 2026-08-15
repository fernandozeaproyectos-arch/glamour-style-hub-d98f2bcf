// Motor único de paginación editorial. El mismo flujo alimenta al flipbook y al
// PDF: se mide el contenido real (título, foto, párrafos), se elige la plantilla
// después de conocer su extensión y ninguna página se cierra mientras quede
// espacio editorialmente aprovechable.

import type { MagazineArticle } from "@/lib/magazine";
import { AD_HEIGHT, type MagazineAd } from "@/lib/magazine-ads";

/** Todas las alturas se expresan en fracción de la caja útil (1 = página completa). */
export type Metrics = {
  /** Altura de la foto de apertura. */
  imageH: number;
  /** Cabecera: categoría + titular + firma. */
  headH: (article: MagazineArticle, lead: boolean) => number;
  /** Cabecera discreta de continuación. */
  contHeadH: number;
  /** Altura de un párrafo en 1 o 2 columnas. */
  paraH: (text: string, columns: 1 | 2) => number;
  /** Altura de una línea de texto. */
  lineH: (columns: 1 | 2) => number;
  /** Altura del pie editorial «Leer la nota completa». */
  tailH: number;
};

/* --------- Estimador por caracteres (usado por el flipbook en el DOM) --------- */
const CHARS_PER_LINE_1 = 92;
const CHARS_PER_LINE_2 = 46;
const LINE_H = 0.0175; // ~57 líneas por página

export const DEFAULT_METRICS: Metrics = {
  imageH: 0.34,
  headH: (a, lead) => (lead ? 0.15 : 0.12) + (a.title.length > 78 ? 0.03 : 0),
  contHeadH: 0.055,
  lineH: () => LINE_H,
  paraH: (text, columns) => {
    const perLine = columns === 2 ? CHARS_PER_LINE_2 : CHARS_PER_LINE_1;
    const lines = Math.max(1, Math.ceil(text.length / perLine));
    const h = lines * LINE_H + 0.008;
    return columns === 2 ? h / 2 : h;
  },
  tailH: 0.03,
};

/* ------------------------------ Reglas ------------------------------ */
/** Ocupación mínima aceptable de una página interior. */
export const MIN_OCCUPANCY = 0.78;
/** Por debajo de esto no se abre una nota nueva en la página. */
const MIN_START_TEXT = 0.1;
/** Remanente mínimo para colocar un recurso de relleno. */
const MIN_FILL_H = 0.12;
/** Texto mínimo para justificar dos columnas. */
const MIN_TWO_COL = 0.2;

export type FillerBlock = {
  kind: "filler";
  variant: "quote" | "data";
  text: string;
  source: string;
  height: number;
};

export type FlowBlock =
  | {
      kind: "article";
      article: MagazineArticle;
      paragraphs: string[];
      withImage: boolean;
      continued: boolean;
      continuesFrom?: number;
      last: boolean;
      columns: 1 | 2;
      dropCap: boolean;
      height: number;
    }
  | { kind: "ad"; ad: MagazineAd; height: number }
  | FillerBlock;

export type FlowPage = { blocks: FlowBlock[] };

/** Frase más citable de la nota (para cerrar composiciones con una cita). */
function pullQuote(article: MagazineArticle): string | null {
  const sentences = article.body
    .join(" ")
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 80 && s.length <= 190);
  if (!sentences.length) return null;
  return sentences.sort((a, b) => Math.abs(130 - a.length) - Math.abs(130 - b.length))[0];
}

/**
 * Empaqueta las notas en páginas continuas midiendo el contenido real.
 * @param offset número de la primera página de contenido.
 */
export function buildFlow(
  articles: MagazineArticle[],
  ads: MagazineAd[],
  offset = 3,
  metrics: Metrics = DEFAULT_METRICS,
): { pages: FlowPage[]; startPageOf: Record<string, number> } {
  const pages: FlowPage[] = [];
  const startPageOf: Record<string, number> = {};
  let current: FlowPage = { blocks: [] };
  let used = 0;
  let adIdx = 0;

  const pageNo = () => offset + pages.length;

  const pushPage = () => {
    pages.push(current);
    current = { blocks: [] };
    used = 0;
  };

  /** Cierra la página aprovechando el remanente con publicidad o una cita. */
  const closePage = (context?: MagazineArticle) => {
    const free = 1 - used;
    if (free >= MIN_FILL_H) {
      const fits = ads
        .filter((a) => AD_HEIGHT[a.size] <= free + 0.05)
        .sort((a, b) => AD_HEIGHT[b.size] - AD_HEIGHT[a.size]);

      if (fits.length) {
        const best = AD_HEIGHT[fits[0].size];
        const pool = fits.filter((a) => AD_HEIGHT[a.size] === best);
        const ad = pool[adIdx % pool.length];
        adIdx += 1;
        current.blocks.push({ kind: "ad", ad, height: free });
        used = 1;
      } else if (context) {
        const quote = pullQuote(context);
        current.blocks.push(
          quote
            ? { kind: "filler", variant: "quote", text: quote, source: context.author, height: free }
            : {
                kind: "filler",
                variant: "data",
                text: context.excerpt || context.title,
                source: context.category,
                height: free,
              },
        );
        used = 1;
      }
    }
    if (current.blocks.length) pushPage();
    else {
      current = { blocks: [] };
      used = 0;
    }
  };

  for (const [index, article] of articles.entries()) {
    const paragraphs = article.body.length ? article.body : article.excerpt ? [article.excerpt] : [];
    if (!paragraphs.length) continue;

    const isLead = index === 0 || article.tier === "principal";
    const hasImage = !!article.image;

    // La plantilla se decide DESPUÉS de medir el texto real de la nota.
    const bulk2 = paragraphs.reduce((acc, p) => acc + metrics.paraH(p, 2), 0);
    const columns: 1 | 2 = bulk2 >= MIN_TWO_COL ? 2 : 1;

    const head = metrics.headH(article, isLead) + (hasImage ? metrics.imageH : 0);

    // Sólo se abre página nueva si de verdad no cabe el arranque de la nota.
    if (used > 0 && 1 - used < head + MIN_START_TEXT) closePage(articles[index - 1]);

    startPageOf[article.slug] = pageNo();

    let first = true;
    let startPage = pageNo();
    const queue = [...paragraphs];

    while (queue.length) {
      const overhead = first ? head : metrics.contHeadH;
      let free = 1 - used - overhead;

      if (free < MIN_START_TEXT) {
        closePage(article);
        continue;
      }

      const taken: string[] = [];
      let textH = 0;
      while (queue.length) {
        const h = metrics.paraH(queue[0], columns);
        if (textH + h > free && taken.length) break;
        taken.push(queue.shift() as string);
        textH += h;
        if (free - textH < metrics.lineH(columns) * 2) break;
      }
      if (!taken.length) taken.push(queue.shift() as string);

      // Anti-huérfanas: un resto mínimo no viaja solo a otra página.
      const restH = queue.reduce((acc, p) => acc + metrics.paraH(p, columns), 0);
      if (queue.length && restH <= metrics.lineH(columns) * 3 && textH + restH <= free + 0.02) {
        taken.push(...queue.splice(0));
        textH += restH;
      }

      const last = queue.length === 0;
      const height = overhead + textH + (last ? metrics.tailH : 0);

      current.blocks.push({
        kind: "article",
        article,
        paragraphs: taken,
        withImage: first && hasImage,
        continued: !first,
        continuesFrom: first ? undefined : startPage,
        last,
        columns,
        dropCap: first && isLead,
        height,
      });
      used = Math.min(1, used + height);
      first = false;

      if (queue.length) {
        startPage = pageNo();
        closePage(article);
      }
    }
  }

  if (current.blocks.length) closePage(articles[articles.length - 1]);

  return { pages, startPageOf };
}

/** Ocupación real de una página (0-1). */
export const occupancyOf = (page: FlowPage) =>
  page.blocks.reduce((acc, b) => acc + b.height, 0);
