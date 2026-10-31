import { expect, test } from "bun:test";
import { normalizeSearch, searchFilter } from "../src/lib/v2/search";

test("search normalizes Unicode and whitespace and bounds query length and pagination", () => {
  expect(
    normalizeSearch({ q: "  Rosali\u0301a\n  Madrid  ", tipo: "eventos", pagina: "2" }),
  ).toEqual({ q: "Rosalía Madrid", tipo: "eventos", pagina: 2 });
  expect(normalizeSearch({ q: "a".repeat(500), tipo: "admin", pagina: -1 })).toEqual({
    q: "a".repeat(100),
    tipo: "todo",
    pagina: 1,
  });
  expect(normalizeSearch({ q: ["private"], pagina: 1001 }).q).toBe("");
  expect(normalizeSearch({ pagina: 1001 }).pagina).toBe(1);
});

test("punctuation and PostgREST operators cannot escape the search expression", () => {
  const filter = searchFilter("Rosalía,()_% ", ["title", "lead"]);
  expect(filter).toBe("and(or(title.ilike.%Rosalía%,lead.ilike.%Rosalía%))");
  expect(searchFilter("%,_()", ["title"])).toBeNull();
  expect(searchFilter("a", ["title"])).toBeNull();
});

test("every search word is required but may match a different public field", () => {
  expect(searchFilter("Madrid concierto Madrid", ["title", "city"])).toBe(
    "and(or(title.ilike.%Madrid%,city.ilike.%Madrid%),or(title.ilike.%concierto%,city.ilike.%concierto%))",
  );
});
