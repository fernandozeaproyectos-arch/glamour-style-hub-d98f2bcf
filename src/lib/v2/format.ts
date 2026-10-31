export function categoryColor(_slugOrId: string | null | undefined): string {
  // Acento dorado unificado Monte Carlo (se puede variar por categoría más adelante)
  return "#d4af37";
}

export function formatDateEs(
  date: string | Date | null | undefined,
  opts: Intl.DateTimeFormatOptions = { dateStyle: "medium" },
  timezone?: string,
): string {
  if (!date) return "";
  return new Date(date).toLocaleString("es-CO", {
    ...opts,
    ...(timezone ? { timeZone: timezone } : {}),
  });
}

export function formatEventDate(
  date: string | null | undefined,
  dateOnly = false,
  timezone?: string,
): { d: string; my: string } {
  if (!date) return { d: "—", my: "" };
  const dt = new Date(date);
  return {
    d: dt.toLocaleDateString("es-CO", {
      day: "2-digit",
      ...{ timeZone: dateOnly ? "UTC" : timezone || "UTC" },
    }),
    my: dt.toLocaleDateString("es-CO", {
      month: "short",
      year: "numeric",
      ...{ timeZone: dateOnly ? "UTC" : timezone || "UTC" },
    }),
  };
}

export const COUNTRY_NAMES: Record<string, string> = {
  MX: "México",
  US: "Estados Unidos",
  CO: "Colombia",
  ES: "España",
  AR: "Argentina",
  CL: "Chile",
  PE: "Perú",
  VE: "Venezuela",
  PR: "Puerto Rico",
  BO: "Bolivia",
  BR: "Brasil",
  CA: "Canadá",
  CR: "Costa Rica",
  EC: "Ecuador",
  PA: "Panamá",
  PY: "Paraguay",
  DO: "República Dominicana",
  UY: "Uruguay",
  TH: "Tailandia",
  TZ: "Tanzania",
  GB: "Reino Unido",
  FR: "Francia",
  IT: "Italia",
};
