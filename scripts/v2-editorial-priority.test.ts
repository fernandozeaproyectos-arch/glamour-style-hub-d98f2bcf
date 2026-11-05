import { expect, test } from "bun:test";
import {
  editorialPriority as rank,
  sourceGeography,
} from "../src/lib/v2/ingest/editorial-priority";
test("Mexico and Latin American subjects lead even when the publisher is Spanish", () => {
  expect(rank("Salma Hayek anuncia nuevo proyecto", "ES").geography).toBe(0);
  expect(rank("Shakira confirma gira en Colombia", "ES").geography).toBe(1);
  expect(rank("Taylor Swift estrena documental", "US").geography).toBe(2);
});
test("local European gossip is withheld, but Hollywood and international pageants remain eligible", () => {
  expect(rank("Una colaboradora de televisión habla de su casa en Madrid", "ES").eligible).toBe(
    false,
  );
  expect(rank("Jennifer Lopez estrena película", "ES").eligible).toBe(true);
  expect(rank("Miss Universo anuncia la final", "ES").eligible).toBe(true);
});
test("concerts precede fashion, beauty, and lifestyle within a geographic tier", () => {
  expect(rank("Conciertos en México esta semana", "MX").topic).toBeLessThan(
    rank("Moda de otoño en México", "MX").topic,
  );
  expect(rank("Maquillaje para México", "MX").topic).toBeLessThan(
    rank("Fitness y bienestar en México", "MX").topic,
  );
});
test("source fallback follows owner geographic order without relabelling article facts", () => {
  expect(
    ["ES", "US", "CO", "MX", "JP"].sort((a, b) => sourceGeography(a) - sourceGeography(b)),
  ).toEqual(["MX", "CO", "US", "ES", "JP"]);
});
