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
test("Medellin slide associates its image only with the exact heading", () => {
  expect(officialImageCandidates(`<div class="slide"><img src="https://api2.teatrometropolitano.com/storage/2106/photo.jpg"><h2 class="slide__title">Festival Reina de Corazones</h2></div>`, "https://teatrometropolitano.com/", "Festival Reina de Corazones")).toEqual(["https://api2.teatrometropolitano.com/storage/2106/photo.jpg"]);
});
test("Lima tries the official original before the styled thumbnail", () => {
  expect(officialImageCandidates(`<img alt="PERUJAZZ" src="/sites/default/files/styles/370x305/public/ImagenesEvento/perujazz.jpg?itok=abc">`, "https://granteatronacional.pe/eventos", "PERUJAZZ")[0]).toBe("https://granteatronacional.pe/sites/default/files/ImagenesEvento/perujazz.jpg");
});
import { test as baseTest, expect as baseExpect } from "bun:test";
import { officialImageCandidates as baseCandidates } from "../src/lib/covers/press-images";
baseTest("resolves relative images against <base href>", () => {
  const html = '<base href="https://www.auditorio.com.mx/" ><img class="imgResp" src="assets/images/cartelera/2026/JesseyJoy/Banner-JyJ.jpg" alt="Jesse y Joy">';
  baseExpect(baseCandidates(html, "https://www.auditorio.com.mx/cartelera/2026/febrero/jesse-y-joy.html", "Jesse y Joy")[0]).toBe("https://www.auditorio.com.mx/assets/images/cartelera/2026/JesseyJoy/Banner-JyJ.jpg");
});
