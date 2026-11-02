import { inventory } from "./catalog";
import { metroCity } from "./location";
export const CITY_EVENT_TARGET = 31;
export interface CityTarget {
  country: string;
  countryName: string;
  city: string;
  events: number;
  target: number;
  remaining: number;
}
export interface CoverageTargets {
  available: boolean;
  cities: CityTarget[];
  errors: string[];
}
export function targetsFromEvents(
  events: Array<{ id: string; country: string | null; city: string | null }>,
): CoverageTargets {
  const counts = new Map<string, number>();
  for (const e of new Map(events.map((e) => [e.id, e])).values()) {
    if (!e.country || !e.city) continue;
    const key = e.country + "|" + metroCity(e.country, e.city);
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return {
    available: true,
    errors: [],
    cities: inventory.map((c) => {
      const events = counts.get(c.country + "|" + c.city) || 0;
      return {
        country: c.country,
        countryName: c.country_name,
        city: c.city,
        events,
        target: CITY_EVENT_TARGET,
        remaining: Math.max(0, CITY_EVENT_TARGET - events),
      };
    }),
  };
}
export function areaDeficit(
  coverage: CoverageTargets,
  country: string,
  city: string | null,
): number {
  if (!coverage.available) return CITY_EVENT_TARGET;
  return Math.max(
    0,
    ...coverage.cities
      .filter((c) => c.country === country && (!city || c.city === metroCity(country, city)))
      .map((c) => c.remaining),
  );
}
export function compareAgendaAreas(
  a: { country: string; city: string | null },
  b: { country: string; city: string | null },
  coverage: CoverageTargets,
): number {
  return (
    Number(b.country === "MX") - Number(a.country === "MX") ||
    areaDeficit(coverage, b.country, b.city) - areaDeficit(coverage, a.country, a.city)
  );
}
export function recordCityChange(
  coverage: CoverageTargets,
  country: string,
  city: string,
  delta: number,
) {
  const row = coverage.cities.find(
    (c) => c.country === country && c.city === metroCity(country, city),
  );
  if (row) {
    row.events = Math.max(0, row.events + delta);
    row.remaining = Math.max(0, row.target - row.events);
  }
}
