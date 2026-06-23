/**
 * Tipos compartidos del motor editorial.
 * Un `DraftArticle` es la unidad atómica que cualquier fuente (externa o
 * generador propio) produce antes de pasar por el quality gate y la
 * inserción en la base de datos.
 */
export type ArticleType = "external" | "profile" | "ranking" | "guide" | "special";

export interface DraftArticle {
  type: ArticleType;
  title: string;
  excerpt: string;
  contentHtml: string;
  categorySlug: string;
  tags: string[];
  coverImageUrl: string;
  coverImageAlt: string;
  /** Identificador estable para deduplicación (URL canónica o `propio:<slug>`). */
  fingerprintInput: string;
  sourceName: string;
  /** URL de la fuente externa; vacío si es contenido propio. */
  sourceUrl: string;
  publishedAt?: string;
}

export interface PublishResult {
  inserted: number;
  skipped: number;
  reasons: string[];
}
