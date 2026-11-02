import { inventory, norm } from "./catalog";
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
  venues?: VenueTarget[];
}
export interface VenueTarget extends CityTarget {
  name: string;
  active: boolean;
}
const venueKey = (country: string, city: string, venue: string) =>
  [country, metroCity(country, city), norm(venue.replace(/\s*\([^)]*\)/g, ""))].join("|");
export function targetsFromEvents(
  events: Array<{ id: string; country: string | null; city: string | null; venue?: string | null }>,
): CoverageTargets {
  const counts = new Map<string, number>();
  const venueCounts = new Map<string, number>();
  for (const e of new Map(events.map((e) => [e.id, e])).values()) {
    if (!e.country || !e.city) continue;
    const key = e.country + "|" + metroCity(e.country, e.city);
    counts.set(key, (counts.get(key) || 0) + 1);
    if (e.venue) {
      const v = venueKey(e.country, e.city, e.venue);
      venueCounts.set(v, (venueCounts.get(v) || 0) + 1);
    }
  }
  return {
    available: true,
    errors: [],
    venues: inventory.flatMap((c) =>
      c.venues.map((v) => {
        const events = venueCounts.get(venueKey(c.country, c.city, v.name)) || 0;
        const active = v.status !== "inactive";
        return {
          country: c.country,
          countryName: c.country_name,
          city: c.city,
          name: v.name,
          active,
          events,
          target: active ? CITY_EVENT_TARGET : 0,
          remaining: active ? Math.max(0, CITY_EVENT_TARGET - events) : 0,
        };
      }),
    ),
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
  a: { country: string; city: string | null; venue?: string | null },
  b: { country: string; city: string | null; venue?: string | null },
  coverage: CoverageTargets,
): number {
  return (
    Number(b.country === "MX") - Number(a.country === "MX") ||
    areaDeficit(coverage, b.country, b.city) - areaDeficit(coverage, a.country, a.city) ||
    venueDeficit(coverage, b) - venueDeficit(coverage, a)
  );
}
function venueDeficit(
  coverage: CoverageTargets,
  area: { country: string; city: string | null; venue?: string | null },
) {
  if (!area.city || !area.venue) return CITY_EVENT_TARGET;
  return (
    coverage.venues?.find(
      (v) =>
        venueKey(v.country, v.city, v.name) === venueKey(area.country, area.city!, area.venue!),
    )?.remaining ?? CITY_EVENT_TARGET
  );
}
export function recordCityChange(
  coverage: CoverageTargets,
  country: string,
  city: string,
  delta: number,
  venue?: string,
) {
  const row = coverage.cities.find(
    (c) => c.country === country && c.city === metroCity(country, city),
  );
  if (row) {
    row.events = Math.max(0, row.events + delta);
    row.remaining = Math.max(0, row.target - row.events);
  }
  const v =
    venue &&
    coverage.venues?.find(
      (v) => venueKey(v.country, v.city, v.name) === venueKey(country, city, venue),
    );
  if (v) {
    v.events = Math.max(0, v.events + delta);
    v.remaining = v.active ? Math.max(0, v.target - v.events) : 0;
  }
}
