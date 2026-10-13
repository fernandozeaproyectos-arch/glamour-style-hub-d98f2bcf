import { describe, expect, test } from "bun:test";
import { bogotaDayRange, normalizeStoryKey } from "../src/lib/mcp/editorial-policy";

describe("Identidad de noticias y día editorial", () => {
  test("La misma historia conserva identidad pese a acentos o capitalización", () => {
    expect(normalizeStoryKey("José Pérez|2026-10-12|ANUNCIO DE GIRA")).toBe(
      normalizeStoryKey("jose perez|2026-10-12|anuncio de gira"),
    );
    expect(normalizeStoryKey("Jose Perez|2026-10-13|cancelacion")).not.toBe(
      normalizeStoryKey("Jose Perez|2026-10-12|anuncio de gira"),
    );
  });
  test("Medianoche UTC todavía pertenece al día anterior en Bogotá", () => {
    expect(bogotaDayRange(new Date("2026-10-13T00:30:00Z"))).toEqual({
      start: "2026-10-12T05:00:00.000Z",
      end: "2026-10-13T05:00:00.000Z",
    });
    expect(bogotaDayRange(new Date("2026-10-13T05:00:00Z"))).toEqual({
      start: "2026-10-13T05:00:00.000Z",
      end: "2026-10-14T05:00:00.000Z",
    });
  });
});
