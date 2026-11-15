import { norm } from "./catalog";
import { metroCity } from "./location";
import type { CoverageTargets } from "./targets";
/** Repair false zeroes from an exact-city RPC using the independently counted metro snapshot. */
export function reconcileMetroCoverage<
  T extends { country: string; city: string; name: string; events: number },
>(venues: T[], targets: CoverageTargets): T[] {
  if (!targets.available) return venues;
  const key = (country: string, city: string, name: string) =>
    [country, metroCity(country, city), norm(name)].join("|");
  const counts = new Map(
    (targets.venues || []).map((v) => [key(v.country, v.city, v.name), v.events]),
  );
  return venues.map((v) => {
    const events = counts.get(key(v.country, v.city, v.name));
    return v.events === 0 && events !== undefined && events > 0 ? { ...v, events } : v;
  });
}
