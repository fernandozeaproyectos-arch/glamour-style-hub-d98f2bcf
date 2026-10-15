import { test, expect } from "bun:test";
import { officialImageCandidates } from "../src/lib/covers/press-images";
test("listing selects only the exact event, not a shared generic or similar-name image", () => {
  const html = `<meta property="og:image" content="/generic.jpg"><img src="/wrong.jpg" alt="Sinfonía por el Perú"><img src="/right.jpg" alt="Sesiones GTN: Sinfonía por el Perú">`;
  expect(officialImageCandidates(html, "https://granteatronacional.pe/eventos", "Sesiones GTN: Sinfonía por el Perú")).toEqual(["https://granteatronacional.pe/right.jpg"]);
});
test("Santander exact event title identifies its background photograph", () => {
  expect(officialImageCandidates(`<section class="evento-titulo" style="background-image: url('https://www.conjuntosantander.com/assets/eventos/christian.jpeg');"><h1>Christian Sands Quartet</h1></section>`, "https://www.conjuntosantander.com/evento/1386", "Christian Sands Quartet")).toEqual(["https://www.conjuntosantander.com/assets/eventos/christian.jpeg"]);
});
test("archive or unrelated image is never chosen to avoid duplication", () => {
  expect(officialImageCandidates(`<img src="/other.jpg" alt="Other artist"><img src="/logo.png" alt="Tini">`, "https://www.kaseyacenter.com/events", "Tini")).toEqual([]);
});