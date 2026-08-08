/**
 * Composición de un post: elige la mejor fotografía entre varias candidatas,
 * calcula el recorte centrado en el sujeto y luego pide la dirección de arte.
 * Lo usan el panel admin y el cron del calendario.
 */
import { POST_H, POST_W, type DesignSpec } from "./types";
import type { ArtDirection } from "./types";

export interface ComposedPost {
  imageUrl: string;
  design: DesignSpec;
  artDirection: ArtDirection;
  caption: string;
  hashtags: string[];
  photoRationale: string;
}

export async function composePostForArticle(input: {
  title: string;
  excerpt: string;
  bodyPlain: string;
  categorySlug: string;
  coverImageUrl?: string | null;
  contentHtml?: string | null;
  sourceUrl?: string | null;
  recentHeadlines?: string[];
  userNotes?: string;
}): Promise<ComposedPost> {
  const { gatherPhotoCandidates } = await import("./image-candidates.server");
  const { selectBestPhoto } = await import("./select-photo.server");
  const { directArt } = await import("./art-director.server");

  const candidates = await gatherPhotoCandidates({
    cover_image_url: input.coverImageUrl ?? null,
    content: input.contentHtml ?? null,
    source_url: input.sourceUrl ?? null,
  });
  if (!candidates.length) throw new Error("La noticia no tiene fotografías utilizables.");

  const photo = await selectBestPhoto({
    candidates,
    title: input.title,
    canvasW: POST_W,
    canvasH: POST_H,
  });

  const subjectNotes = `ENCUADRE FIJADO POR EL SISTEMA: no cambies crop. La persona ya está centrada y completa (${photo.rationale}). Coloca el texto en el espacio negativo fuera de la caja del sujeto (x ${(photo.subject.box.x * 100).toFixed(0)}%-${((photo.subject.box.x + photo.subject.box.w) * 100).toFixed(0)}%, y ${(photo.subject.box.y * 100).toFixed(0)}%-${((photo.subject.box.y + photo.subject.box.h) * 100).toFixed(0)}%).`;

  const result = await directArt({
    imageUrl: photo.url,
    title: input.title,
    excerpt: input.excerpt,
    bodyPlain: input.bodyPlain,
    categorySlug: input.categorySlug,
    mode: "full",
    recentHeadlines: input.recentHeadlines,
    userNotes: [input.userNotes, subjectNotes].filter(Boolean).join("\n"),
  });

  return {
    imageUrl: photo.url,
    design: {
      ...result.design,
      crop: { ...photo.crop, subject: photo.subject },
    },
    artDirection: result.artDirection,
    caption: result.caption,
    hashtags: result.hashtags,
    photoRationale: photo.rationale,
  };
}
