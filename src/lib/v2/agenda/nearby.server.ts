import { getUpcomingEvents } from "../data";
import { cityCentre, distanceKm, eventAreaRank, metroCity, type VisitorArea } from "./location";
import regions from "./regions.json";
import type { EventRow } from "../types";

/** Query the local area before the global limit, so far-away events cannot crowd it out. */
export async function nearbyEvents(area: VisitorArea | null, limit: number): Promise<EventRow[]> {
  if (!area) return getUpcomingEvents({ limit });
  const nearbyCities = [
    ...new Set([
      ...(area.city ? metroAliases(area.country, area.city) : []),
      ...regions
        .filter((r) => {
          const centre = cityCentre(r.country, r.city);
          return (
            r.country === area.country &&
            centre &&
            area.latitude !== null &&
            area.longitude !== null &&
            distanceKm(centre, [area.latitude, area.longitude]) <= 100
          );
        })
        .flatMap((r) => metroAliases(r.country, r.city)),
    ]),
  ];
  const [country, local] = await Promise.all([
    getUpcomingEvents({ country: area.country, limit: Math.max(120, limit * 2) }),
    nearbyCities.length
      ? getUpcomingEvents({
          country: area.country,
          cities: nearbyCities,
          limit,
        })
      : Promise.resolve([]),
  ]);
  const ranked = [...new Map([...local, ...country].map((e) => [e.id, e])).values()].sort(
    (a, b) =>
      eventAreaRank(a, area) - eventAreaRank(b, area) ||
      (a.starts_at || "").localeCompare(b.starts_at || "") ||
      a.id.localeCompare(b.id),
  );
  if (ranked.length >= limit) return ranked.slice(0, limit);
  const global = await getUpcomingEvents({ limit });
  return [...new Map([...ranked, ...global].map((e) => [e.id, e])).values()].slice(0, limit);
}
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
