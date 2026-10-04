/**
 * Lista configurable de fuentes OFICIALES, AUTORIZADAS y RECONOCIDAS.
 *
 * Solo estas fuentes (y el contenido propio) pueden publicarse automáticamente.
 * Reglas:
 *  - "official": sitio/RSS oficial del artista, recinto, promotora, certamen,
 *    televisora o comunicado. Usa el sistema determinista existente.
 *  - "authorized": medio con convenio REAL de distribución. Registrar aquí solo
 *    con autorización por escrito (anotar el acuerdo en `agreement`).
 *  - "recognized": medio periodístico o especializado con trayectoria pública.
 *    Se usa únicamente como fuente atribuida; nunca se presenta como autoría propia.
 *
 * Vacía a propósito: no se registran fuentes de ejemplo ni autorizaciones inventadas.
 */
export interface RegisteredSource {
  name: string;
  rss: string;
  category: string;
  type: "official" | "authorized" | "recognized";
  /** Referencia del convenio (obligatoria para "authorized"). */
  agreement?: string;
}

export const REGISTERED_SOURCES: RegisteredSource[] = [
  {
    name: "Miss Universe",
    rss: "https://www.missuniverse.com/feed/",
    category: "certamenes",
    type: "official",
  },
];
