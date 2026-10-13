/** Explicit removal requested by the site owner; do not recreate the test note. */
export function suppressedEvent(url: string, subject: string, date: string): boolean {
  return (
    url === "https://www.auditorio.com.mx/cartelera/2026/octubre/hombres-g.html" &&
    subject === "Hombres G" &&
    date.slice(0, 10) === "2026-10-14"
  );
}
