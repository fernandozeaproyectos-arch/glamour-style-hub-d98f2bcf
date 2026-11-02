import { getUpcomingEvents } from "../data";
import { cityCentre, distanceKm, eventAreaRank, metroCity, type VisitorArea } from "./location";
import regions from "./regions.json";
import { metroAliases } from "./area-filter";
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
