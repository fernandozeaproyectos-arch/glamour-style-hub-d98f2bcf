import { expect, test, mock } from "bun:test";
import { visitorArea, eventAreaRank, cityCentre, metroCity } from "../src/lib/v2/agenda/location";
import regions from "../src/lib/v2/agenda/regions.json";
test("all 50 supplied cities have approximate centres, and metros retain the real city labels", () => {
  expect(regions).toHaveLength(50);
  for (const r of regions) expect(cityCentre(r.country, r.city)).not.toBeNull();
  expect(metroCity("MX", "Zapopan")).toBe("Guadalajara");
  expect(metroCity("US", "Los Angeles")).toBe("Los Ángeles");
  expect(metroCity("CO", "San José")).toBe("San José");
});
test("edge location is sanitized and unknown countries never become a guessed home location", () => {
  expect(visitorArea({ country: "XX", city: "Bogotá" })).toBeNull();
  expect(
    visitorArea({ country: "CO", city: "Bogot%C3%A1", latitude: "4.71", longitude: "-74.07" }),
  ).toEqual({ country: "CO", city: "Bogotá", latitude: 4.71, longitude: -74.07 });
  const area = visitorArea({ country: "MX", city: "<Zapopan>", latitude: 500, longitude: "" })!;
  expect(area.city).toBe("Guadalajara");
  expect(area.latitude).toBeNull();
  expect(area.longitude).toBeNull();
});
test("events rank local metro, near IP coordinates, same country, then international", () => {
  const area = visitorArea({
    country: "CL",
    city: "Santiago",
    latitude: -33.02,
    longitude: -71.54,
  })!;
  expect(eventAreaRank({ country: "CL", city: "Santiago" }, area)).toBe(0);
  expect(eventAreaRank({ country: "CL", city: "Viña del Mar" }, area)).toBe(1);
  expect(eventAreaRank({ country: "CL", city: "Concepción" }, area)).toBe(2);
  expect(eventAreaRank({ country: "CO", city: "Bogotá" }, area)).toBe(3);
});
const fixtures = [
  { id: "global", country: "US", city: "Dallas", starts_at: "2026-11-01", image_url: "dallas.jpg" },
  {
    id: "mx",
    country: "MX",
    city: "Ciudad de México",
    starts_at: "2026-11-02",
    image_url: "mexico.jpg",
  },
  {
    id: "local",
    country: "MX",
    city: "Zapopan",
    starts_at: "2026-12-31",
    image_url: "zapopan.jpg",
  },
];
mock.module("../src/lib/v2/data", () => ({
  getUpcomingEvents: async (opts: { country?: string; cities?: string[]; limit: number }) =>
    fixtures
      .filter(
        (e) =>
          (!opts.country || e.country === opts.country) &&
          (!opts.cities || opts.cities.includes(e.city)),
      )
      .slice(0, opts.limit),
}));
const { nearbyEvents } = await import("../src/lib/v2/agenda/nearby.server");
test("home queries local cities before global limit and fills missing coverage honestly", async () => {
  const mx = visitorArea({ country: "MX", city: "Guadalajara" });
  expect((await nearbyEvents(mx, 2)).map((e) => e.id)).toEqual(["local", "mx"]);
  expect(
    (await nearbyEvents(visitorArea({ country: "CO", city: "Bogotá" }), 2)).map((e) => e.id),
  ).toEqual(["global", "mx"]);
  expect((await nearbyEvents(null, 2)).map((e) => e.id)).toEqual(["global", "mx"]);
});
