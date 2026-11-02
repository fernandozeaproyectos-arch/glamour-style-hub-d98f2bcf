import regions from "./regions.json";
import { metroCity } from "./location";
import { norm } from "./catalog";

export function metroAliases(country: string, city: string): string[] {
  const metro = metroCity(country, city);
  const groups: Record<string, string[]> = {
    "MX|Guadalajara": ["Guadalajara", "Zapopan", "Tlajomulco de Zúñiga", "Tlaquepaque"],
    "MX|Monterrey": [
      "Monterrey",
      "San Pedro Garza García",
      "San Nicolás de los Garza",
      "Guadalupe",
      "Apodaca",
      "Santa Catarina",
    ],
    "US|Nueva York": ["Nueva York", "New York", "Brooklyn", "East Rutherford"],
    "US|Los Ángeles": ["Los Ángeles", "Los Angeles", "Inglewood"],
    "US|Dallas": ["Dallas", "Arlington", "Irving"],
    "US|Houston": ["Houston", "The Woodlands"],
    "US|Miami": ["Miami", "Miami Beach", "Miami Gardens"],
    "US|Las Vegas": ["Las Vegas", "Paradise"],
    "US|Boston": ["Boston", "Foxborough", "Cambridge"],
    "EC|Guayaquil": ["Guayaquil", "Samborondón"],
    "MX|Ciudad de México": ["Ciudad de México", "Mexico City", "CDMX"],
  };
  return [...new Set([city, ...(groups[country + "|" + metro] || [metro])])];
}

/** Resolve a supplied city against the owner's inventory, preserving explicit country filters. */
export function agendaAreaFilter(
  country?: string,
  city?: string,
): { country?: string; city?: string; cities?: string[] } {
  if (!city) return { country };
  if (country) return { country, cities: metroAliases(country, city) };
  const matches = regions.filter((r) => norm(r.city) === norm(metroCity(r.country, city)));
  if (matches.length === 1)
    return { country: matches[0].country, cities: metroAliases(matches[0].country, city) };
  return { city };
}
