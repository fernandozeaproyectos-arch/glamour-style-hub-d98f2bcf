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
  sourceType?: SourceType;
  publicationMode?: PublicationMode;
  /** Si existe, la nota entra a revisión y NO se publica automáticamente. */
  reviewReason?: string;
  /** Evidencia comprobable; nunca inferida del tamaño del texto. */
  evidence?: {
    kind: "structured_event" | "licensed_full_text";
    url: string;
    checkedAt: string;
    permission?: string;
  };
  imagePermission?: string;
  author?: string;
  /** Exact subject from verified event facts, never inferred from a headline. */
  photoSubject?: string;
  photo?: LicensedPhoto;
  eventFacts?: { name: string; date: string; city: string; venue: string };
  supportingSources?: Array<{ name: string; url: string }>;
  fingerprintAliases?: string[];
}

export interface LicensedPhoto {
  provider: "wikimedia-commons";
  subject: string;
  entityId: string;
  fileTitle: string;
  url: string;
  pageUrl: string;
  credit: string;
  license: string;
  licenseUrl: string;
  checkedAt: string;
  /** An archive photograph of the subject, not evidence of this performance. */
  scope: "subject-archive";
  /** Source metadata for editorial review; never copied into reporting. */
  description?: string;
}

export type SourceType = "own" | "official" | "authorized" | "recognized" | "external" | "doubtful";
export type PublicationMode = "original" | "official_brief" | "distributed" | "excerpt" | "review";

export interface PublishResult {
  inserted: number;
  published: number;
  queued: number;
  skipped: number;
  reasons: string[];
}
