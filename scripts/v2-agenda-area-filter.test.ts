import { expect, test } from "bun:test";
import { agendaAreaFilter } from "../src/lib/v2/agenda/area-filter";

test("a Guadalajara search includes Zapopan even without the country selector", () => {
  expect(agendaAreaFilter(undefined, "Guadalajara")).toEqual(agendaAreaFilter("MX", "Guadalajara"));
  const filter = agendaAreaFilter(undefined, "guadalajara");
  expect(filter.country).toBe("MX");
  expect(filter.cities).toContain("Zapopan");
  expect(filter.cities).toContain("Tlajomulco de Zúñiga");
});
test("physical municipalities resolve to the owner's metro inventory; explicit countries are preserved", () => {
  expect(agendaAreaFilter(undefined, "Zapopan").cities).toContain("Guadalajara");
  expect(agendaAreaFilter("CO", "Guadalajara")).toEqual({ country: "CO", cities: ["Guadalajara"] });
  expect(agendaAreaFilter(undefined, "Ciudad no registrada")).toEqual({
    city: "Ciudad no registrada",
  });
  expect(agendaAreaFilter(undefined, undefined)).toEqual({ country: undefined });
});
