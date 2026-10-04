/**
 * Lista configurable de fuentes OFICIALES y AUTORIZADAS.
 *
 * Solo estas fuentes (y el contenido propio) pueden publicarse automáticamente.
 * Reglas:
 *  - "official": sitio/RSS oficial del artista, recinto, promotora, certamen,
 *    televisora o comunicado. Usa el sistema determinista existente.
 *  - "authorized": medio con convenio REAL de distribución. Registrar aquí solo
 *    con autorización por escrito (anotar el acuerdo en `agreement`).
 *
 * Vacía a propósito: no se registran fuentes de ejemplo ni autorizaciones inventadas.
 */
export interface RegisteredSource {
  name: string;
  rss: string;
  category: string;
  type: "official" | "authorized";
  /** Referencia del convenio (obligatoria para "authorized"). */
  agreement?: string;
}

export const REGISTERED_SOURCES: RegisteredSource[] = [];
