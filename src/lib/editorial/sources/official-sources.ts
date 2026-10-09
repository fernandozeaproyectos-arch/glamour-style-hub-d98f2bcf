/**
 * Lista configurable de fuentes OFICIALES, AUTORIZADAS y RECONOCIDAS.
 *
 * La clasificación no basta para publicar: se exigen evidencia y permisos.
 * Reglas:
 *  - "official": sitio/RSS oficial del artista, recinto, promotora, certamen,
 *    televisora o comunicado. Usa el sistema determinista existente.
 *  - "authorized": medio con convenio REAL de distribución. Registrar aquí solo
 *    con autorización por escrito (anotar el acuerdo en `agreement`).
 *  - "recognized": medio periodístico o especializado usado para detectar temas.
 *    Su texto no se convierte en contenido público automáticamente.
 *
 * No se registran autorizaciones inventadas ni fuentes de ejemplo activas.
 */
export interface RegisteredSource {
  name: string;
  rss: string;
  category: string;
  type: "official" | "authorized" | "recognized";
  /** Referencia del convenio (obligatoria para "authorized"). */
  agreement?: string;
  /** Permiso documentado para el texto completo; ser oficial no lo implica. */
  fullTextPermission?: string;
  imagePermission?: string;
  /** Declaración editorial de que el feed entrega cuerpos completos. */
  fullContent?: boolean;
  /** Páginas oficiales con MusicEvent/Event JSON-LD para redactar desde datos. */
  eventPages?: string[];
  /** Use official event pages rather than treating the site as an RSS feed. */
  eventOnly?: boolean;
  /** Discover a bounded set of event-detail links on the configured pages. */
  discoverEvents?: boolean;
}

export const REGISTERED_SOURCES: RegisteredSource[] = [
  {
    name: "Auditorio Nacional",
    rss: "https://www.auditorio.com.mx/",
    category: "celebridades",
    type: "official",
    eventPages: ["https://www.auditorio.com.mx/"],
    eventOnly: true,
    discoverEvents: true,
  },
  {
    name: "OCESA",
    rss: "https://www.ocesa.com.mx/",
    category: "celebridades",
    type: "official",
    eventPages: ["https://www.ocesa.com.mx/"],
    eventOnly: true,
    discoverEvents: true,
  },
  {
    name: "Miss Universe",
    rss: "https://www.missuniverse.com/feed/",
    category: "certamenes",
    type: "official",
  },
];
