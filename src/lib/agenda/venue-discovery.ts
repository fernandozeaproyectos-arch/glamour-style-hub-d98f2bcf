import { countryCode } from "./geography";
import { jsonLdNodes } from "./extract";
import { normalizeIdentity } from "./policy";
import { sameSourceOrigin, publicHttpsUrl } from "../editorial/policy";
import type { City, Venue } from "./types";
type Node = Record<string, unknown>;
const obj = (v: unknown): Node =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Node) : {};
const text = (v: unknown) => (typeof v === "string" ? v.replace(/<[^>]*>/g, " ").trim() : "");
/** Discover private candidates from official facts. Never auto-certify a venue. */
export function discoveredVenues(
  html: string,
  url: string,
  cities: City[],
  existing: Venue[],
  defaultCity: string | null,
) {
  const result = new Map<string, Partial<Venue>>();
  for (const node of jsonLdNodes(html)) {
    const location = obj(node.location),
      address = obj(location.address);
    const name = text(location.name);
    if (name.length < 3 || name.length > 240) continue;
    const locality = normalizeIdentity(text(address.addressLocality));
    const rawCountry = text(address.addressCountry) || text(obj(address.addressCountry).name);
    const country = rawCountry ? countryCode(rawCountry) : null;
    if (rawCountry && !country) continue;
    const matches = cities.filter(
      (c) =>
        (!defaultCity || c.id === defaultCity) &&
        (!locality ||
          [c.name, ...(c.aliases ?? [])].some((n) => normalizeIdentity(n) === locality)) &&
        (!country ||
          c.country_code === country ||
          normalizeIdentity(c.country_name) === normalizeIdentity(country)),
    );
    if (matches.length !== 1) continue;
    const city = matches[0];
    if (
      existing.some(
        (v) =>
          v.city_id === city.id &&
          [v.name, ...v.aliases].some((a) => normalizeIdentity(a) === normalizeIdentity(name)),
      )
    )
      continue;
    const street = text(address.streetAddress);
    const full =
      street.length > 5
        ? [street, text(address.postalCode), city.name, city.region, city.country_name]
            .filter(Boolean)
            .join(", ")
        : null;
    const website = text(location.url);
    const geo = obj(location.geo);
    const lat = typeof geo.latitude === "number" ? geo.latitude : null;
    const lng = typeof geo.longitude === "number" ? geo.longitude : null;
    const slug = `${city.id}-${normalizeIdentity(name).replaceAll(" ", "-")}`
      .slice(0, 200)
      .replace(/-$/, "");
    result.set(slug, {
      slug,
      name,
      city_id: city.id,
      aliases: [],
      address: full,
      website: publicHttpsUrl(website) && sameSourceOrigin(website, url) ? website : null,
      latitude: lat !== null && lat >= -90 && lat <= 90 ? lat : null,
      longitude: lng !== null && lng >= -180 && lng <= 180 ? lng : null,
      kind: "venue",
      is_verified: false,
      verified_at: null,
    });
  }
  return [...result.values()].slice(0, 100);
}
