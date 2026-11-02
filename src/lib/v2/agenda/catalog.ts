import inventory from "./venue-inventory.json";
export { inventory };
export const AGENDA_COUNTRIES = [
  ...new Map(
    inventory.map((c) => [c.country, { code: c.country, label: c.country_name }]),
  ).values(),
];
export interface AgendaSource {
  id: string;
  name: string;
  url: string;
  country: string;
  city: string | null;
  venue: string | null;
  timezone: string;
  format: "auto" | "rss" | "ical";
  enabled: boolean;
  cursor: number;
  failures: number;
  pending_urls?: string[];
}
/** These URLs are configured targets, not assertions of successful coverage. */
export const sourceSeeds = [
  [
    "Auditorio Nacional",
    "https://www.auditorio.com.mx/cartelera/",
    "MX",
    "Ciudad de México",
    "Auditorio Nacional",
    "America/Mexico_City",
  ],
  ["OCESA", "https://www.ocesa.com.mx/", "MX", "", "", "America/Mexico_City"],
  [
    "Movistar Arena Argentina",
    "https://movistararena.com.ar/",
    "AR",
    "Buenos Aires",
    "Movistar Arena",
    "America/Argentina/Buenos_Aires",
  ],
  [
    "Teatro Colón",
    "https://teatrocolon.org.ar/",
    "AR",
    "Buenos Aires",
    "Teatro Colón",
    "America/Argentina/Buenos_Aires",
  ],
  [
    "Fexpocruz",
    "https://www.fexpocruz.com.bo/",
    "BO",
    "Santa Cruz de la Sierra",
    "",
    "America/La_Paz",
  ],
  [
    "Allianz Parque",
    "https://allianzparque.com.br/",
    "BR",
    "São Paulo",
    "Allianz Parque",
    "America/Sao_Paulo",
  ],
  [
    "Scotiabank Arena RSS",
    "https://www.scotiabankarena.com/events/rss",
    "CA",
    "Toronto",
    "Scotiabank Arena",
    "America/Toronto",
  ],
  [
    "Movistar Arena Chile",
    "https://www.movistararena.cl/",
    "CL",
    "Santiago",
    "Movistar Arena Santiago",
    "America/Santiago",
  ],
  [
    "Municipal de Santiago",
    "https://municipal.cl/",
    "CL",
    "Santiago",
    "Teatro Municipal de Santiago",
    "America/Santiago",
  ],
  [
    "Movistar Arena Bogotá",
    "https://movistararena.co/",
    "CO",
    "Bogotá",
    "Movistar Arena Bogotá",
    "America/Bogota",
  ],
  [
    "Teatro Metropolitano",
    "https://www.teatrometropolitano.com/",
    "CO",
    "Medellín",
    "Teatro Metropolitano de Medellín",
    "America/Bogota",
  ],
  [
    "Teatro Mayor",
    "https://www.teatromayor.org/",
    "CO",
    "Bogotá",
    "Teatro Mayor Julio Mario Santo Domingo",
    "America/Bogota",
  ],
  [
    "Teatro Nacional Costa Rica",
    "https://www.teatronacional.go.cr/",
    "CR",
    "San José",
    "Teatro Nacional de Costa Rica",
    "America/Costa_Rica",
  ],
  [
    "Teatro Sánchez Aguilar",
    "https://www.teatrosanchezaguilar.org/",
    "EC",
    "Samborondón",
    "Teatro Sánchez Aguilar",
    "America/Guayaquil",
  ],
  [
    "Kaseya Center RSS",
    "https://www.kaseyacenter.com/events/rss",
    "US",
    "Miami",
    "Kaseya Center",
    "America/New_York",
  ],
  [
    "Crypto.com Arena RSS",
    "https://www.cryptoarena.com/events/rss",
    "US",
    "Los Ángeles",
    "Crypto.com Arena",
    "America/Los_Angeles",
  ],
  [
    "United Center",
    "https://www.unitedcenter.com/events/",
    "US",
    "Chicago",
    "United Center",
    "America/Chicago",
  ],
  [
    "American Airlines Center RSS",
    "https://www.americanairlinescenter.com/events/rss",
    "US",
    "Dallas",
    "American Airlines Center",
    "America/Chicago",
  ],
  [
    "Toyota Center RSS",
    "https://www.toyotacenter.com/events/rss",
    "US",
    "Houston",
    "Toyota Center",
    "America/Chicago",
  ],
  [
    "Gran Teatro Nacional",
    "https://granteatronacional.pe/programacion",
    "PE",
    "Lima",
    "Gran Teatro Nacional del Perú",
    "America/Lima",
  ],
  [
    "Coliseo de Puerto Rico RSS",
    "https://www.coliseodepuertorico.com/events/rss",
    "PR",
    "San Juan",
    "Coliseo de Puerto Rico José Miguel Agrelot",
    "America/Puerto_Rico",
  ],
  [
    "Ministerio de Cultura de Panamá RSS",
    "https://micultura.gob.pa/feed/",
    "PA",
    "",
    "",
    "America/Panama",
  ],
  [
    "Municipalidad de Asunción RSS",
    "https://www.asuncion.gov.py/feed/",
    "PY",
    "Asunción",
    "",
    "America/Asuncion",
  ],
  [
    "Teatro Nacional República Dominicana",
    "https://www.teatronacional.gob.do/",
    "DO",
    "Santo Domingo",
    "Teatro Nacional Eduardo Brito",
    "America/Santo_Domingo",
  ],
  [
    "Antel Arena",
    "https://www.antelarena.com.uy/",
    "UY",
    "Montevideo",
    "Antel Arena",
    "America/Montevideo",
  ],
  [
    "Teatro Teresa Carreño",
    "https://www.teatroteresacarreno.gob.ve/",
    "VE",
    "Caracas",
    "Teatro Teresa Carreño",
    "America/Caracas",
  ],
] as const;
export function norm(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}
export function timezoneFor(country: string, city: string, fallback: string): string {
  const aliases: Record<string, string> = {
    "new york": "nueva york",
    "los angeles": "los angeles",
    "mexico city": "ciudad de mexico",
    "rio de janeiro": "rio de janeiro",
    "sao paulo": "sao paulo",
  };
  const name = aliases[norm(city)] || norm(city);
  return (
    inventory.find((c) => c.country === country && norm(c.city) === name)?.timezone || fallback
  );
}

export function canonicalCity(country: string, city: string): string {
  // Some official Mexican listings append the state; only strip it for known cities.
  if (country === "MX" && city.includes(",")) {
    const local = city.split(",")[0].trim();
    const supplied = inventory.find((c) => c.country === country && norm(c.city) === norm(local));
    if (supplied) return supplied.city;
  }
  const aliases: Record<string, string> = {
    "new york": "nueva york",
    "new york city": "nueva york",
    "mexico city": "ciudad de mexico",
    cdmx: "ciudad de mexico",
    cartagena: "cartagena de indias",
    "santiago de chile": "santiago",
  };
  const normalized = aliases[norm(city)] || norm(city);
  return inventory.find((c) => c.country === country && norm(c.city) === normalized)?.city || city;
}
