import { expect, test } from "bun:test";
import { reconcileMetroCoverage } from "../src/lib/v2/agenda/coverage-metro";
const venue = {
  country: "MX",
  city: "Guadalajara",
  name: "Auditorio Telmex",
  events: 0,
  status: "candidate",
};
const targets = {
  available: true,
  cities: [],
  errors: [],
  venues: [
    {
      country: "MX",
      countryName: "México",
      city: "Zapopan",
      name: "Auditorio Telmex",
      events: 15,
      target: 31,
      remaining: 16,
      active: true,
    },
  ],
};
test("Zapopan events count toward Guadalajara metro without falsely verifying the venue", () => {
  const [result] = reconcileMetroCoverage([venue], targets);
  expect(result.events).toBe(15);
  expect(result.status).toBe("candidate");
});
test("unavailable snapshots, other venues and existing positive counts are preserved", () => {
  expect(
    reconcileMetroCoverage([venue], { available: false, cities: [], errors: ["offline"] })[0]
      .events,
  ).toBe(0);
  expect(reconcileMetroCoverage([{ ...venue, name: "Teatro Diana" }], targets)[0].events).toBe(0);
  expect(reconcileMetroCoverage([{ ...venue, events: 2 }], targets)[0].events).toBe(2);
});
