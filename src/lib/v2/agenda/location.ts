import regions from "./regions.json";
import { norm } from "./catalog";

export interface VisitorArea {
  country: string;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
}
// City centres are only used to rank approximate IP locations, never as venue addresses.
const CENTRES: Record<string, [number, number]> = {
  "AR|Buenos Aires": [-34.604, -58.382],
  "AR|Córdoba": [-31.42, -64.189],
  "AR|Rosario": [-32.947, -60.639],
  "BO|La Paz": [-16.5, -68.15],
  "BO|Santa Cruz de la Sierra": [-17.784, -63.181],
  "BR|São Paulo": [-23.551, -46.633],
  "BR|Río de Janeiro": [-22.907, -43.173],
  "BR|Belo Horizonte": [-19.917, -43.934],
  "BR|Brasilia": [-15.794, -47.883],
  "CA|Toronto": [43.653, -79.383],
  "CA|Montreal": [45.502, -73.567],
  "CA|Vancouver": [49.283, -123.121],
  "CL|Santiago": [-33.449, -70.669],
  "CL|Viña del Mar": [-33.015, -71.55],
  "CO|Bogotá": [4.711, -74.072],
  "CO|Medellín": [6.244, -75.581],
  "CO|Cartagena de Indias": [10.391, -75.479],
  "CO|Cali": [3.452, -76.532],
  "CO|Barranquilla": [10.963, -74.796],
  "CR|San José": [9.929, -84.091],
  "EC|Quito": [-0.181, -78.468],
  "EC|Guayaquil": [-2.171, -79.922],
  "US|Nueva York": [40.713, -74.006],
  "US|Las Vegas": [36.17, -115.14],
  "US|Miami": [25.762, -80.192],
  "US|Chicago": [41.878, -87.63],
  "US|Los Ángeles": [34.052, -118.244],
  "US|Orlando": [28.538, -81.379],
  "US|Atlanta": [33.749, -84.388],
  "US|San Francisco": [37.775, -122.419],
  "US|Houston": [29.76, -95.37],
  "US|Dallas": [32.777, -96.797],
  "US|Boston": [42.36, -71.059],
  "US|Washington D.C.": [38.907, -77.037],
  "US|Seattle": [47.606, -122.332],
  "MX|Ciudad de México": [19.433, -99.133],
  "MX|Guadalajara": [20.66, -103.35],
  "MX|Monterrey": [25.687, -100.316],
  "MX|Cancún": [21.162, -86.852],
  "MX|Mérida": [20.968, -89.593],
  "MX|Puebla": [19.042, -98.206],
  "MX|Querétaro": [20.589, -100.39],
  "PA|Ciudad de Panamá": [8.982, -79.52],
  "PY|Asunción": [-25.263, -57.576],
  "PE|Lima": [-12.046, -77.043],
  "PR|San Juan": [18.466, -66.106],
  "DO|Punta Cana": [18.582, -68.405],
  "DO|Santo Domingo": [18.486, -69.931],
  "UY|Montevideo": [-34.901, -56.165],
  "VE|Caracas": [10.48, -66.904],
};
const ALIASES: Record<string, string> = {
  "new york": "Nueva York",
  "new york city": "Nueva York",
  brooklyn: "Nueva York",
  manhattan: "Nueva York",
  "east rutherford": "Nueva York",
  "las vegas": "Las Vegas",
  paradise: "Las Vegas",
  "miami beach": "Miami",
  inglewood: "Los Ángeles",
  hollywood: "Los Ángeles",
  "lake buena vista": "Orlando",
  "the woodlands": "Houston",
  arlington: "Dallas",
  irving: "Dallas",
  foxborough: "Boston",
  cambridge: "Boston",
  washington: "Washington D.C.",
  "washington dc": "Washington D.C.",
  "ciudad de mexico": "Ciudad de México",
  "mexico city": "Ciudad de México",
  cdmx: "Ciudad de México",
  zapopan: "Guadalajara",
  tlajomulco: "Guadalajara",
  "tlajomulco de zuniga": "Guadalajara",
  tlaquepaque: "Guadalajara",
  "san pedro garza garcia": "Monterrey",
  guadalupe: "Monterrey",
  apodaca: "Monterrey",
  "san nicolas de los garza": "Monterrey",
  "santa catarina": "Monterrey",
  samborondon: "Guayaquil",
  cartagena: "Cartagena de Indias",
  "panama city": "Ciudad de Panamá",
  panama: "Ciudad de Panamá",
  "rio de janeiro": "Río de Janeiro",
  brasilia: "Brasilia",
  "vina del mar": "Viña del Mar",
  "santiago de chile": "Santiago",
};
export function metroCity(country: string, city: string): string {
  const name = norm(city);
  const alias = ALIASES[name];
  return (
    regions.find((r) => r.country === country && norm(r.city) === norm(alias || city))?.city || city
  );
}
export function cityCentre(country: string, city: string): [number, number] | null {
  return CENTRES[country + "|" + metroCity(country, city)] || null;
}
export function distanceKm(a: [number, number], b: [number, number]): number {
  const rad = (n: number) => (n * Math.PI) / 180;
  const lat = rad(b[0] - a[0]),
    lng = rad(b[1] - a[1]);
  return (
    12742 *
    Math.asin(
      Math.min(
        1,
        Math.sqrt(
          Math.sin(lat / 2) ** 2 +
            Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(lng / 2) ** 2,
        ),
      ),
    )
  );
}
/** Sanitized edge metadata only. The IP address is neither returned nor stored. */
export function visitorArea(raw: Record<string, unknown>): VisitorArea | null {
  const country = typeof raw.country === "string" ? raw.country.toUpperCase() : "";
  if (!/^[A-Z]{2}$/.test(country) || ["XX", "ZZ", "T1"].includes(country)) return null;
  let city = typeof raw.city === "string" ? raw.city : "";
  try {
    city = decodeURIComponent(city);
  } catch {
    /* retain ordinary Unicode */
  }
  city = city
    .replace(/[\p{C}<>]/gu, "")
    .trim()
    .slice(0, 100);
  const coordinate = (v: unknown, max: number) => {
    if (v == null || v === "") return null;
    const n = Number(v);
    return Number.isFinite(n) && Math.abs(n) <= max ? n : null;
  };
  const latitude = coordinate(raw.latitude, 90),
    longitude = coordinate(raw.longitude, 180);
  return {
    country,
    city: city ? metroCity(country, city) : null,
    latitude: latitude !== null && longitude !== null ? latitude : null,
    longitude: latitude !== null && longitude !== null ? longitude : null,
  };
}
export function eventAreaRank(
  event: { country: string | null; city: string | null },
  area: VisitorArea,
): number {
  if (event.country !== area.country) return 3;
  if (
    event.city &&
    area.city &&
    norm(metroCity(area.country, event.city)) === norm(metroCity(area.country, area.city))
  )
    return 0;
  const centre = event.city ? cityCentre(area.country, event.city) : null;
  if (
    centre &&
    area.latitude !== null &&
    area.longitude !== null &&
    distanceKm(centre, [area.latitude, area.longitude]) <= 100
  )
    return 1;
  return 2;
}
