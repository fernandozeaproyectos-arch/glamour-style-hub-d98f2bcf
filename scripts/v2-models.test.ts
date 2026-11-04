import { expect, test } from "bun:test";
import { validateApplication, verifyFile } from "../src/lib/v2/talent/validation";
function valid() {
  const f = new FormData();
  for (const [k, v] of Object.entries({
    name: "Modelo de prueba",
    city: "León",
    country: "México",
    instagram: "@modelo.prueba",
    specialties: "Modelo comercial",
    size: "M",
    email: "test@example.com",
    height: "175",
    consent: "on",
  }))
    f.set(k, v);
  for (let i = 0; i < 4; i++)
    f.append(
      "photos",
      new File([new Uint8Array([255, 216, 255, 224])], `photo${i}.jpg`, { type: "image/jpeg" }),
    );
  return f;
}
test("minimum four photos and all profile fields; optional video", () => {
  expect(validateApplication(valid()).photos).toHaveLength(4);
  const f = valid();
  f.delete("photos");
  expect(() => validateApplication(f)).toThrow("cuatro");
  const missing = valid();
  missing.delete("city");
  expect(() => validateApplication(missing)).toThrow("Completa");
});
test("consent and limits are enforced server side", () => {
  const f = valid();
  f.delete("consent");
  expect(() => validateApplication(f)).toThrow("autorización");
  const big = valid();
  big.append(
    "photos",
    new File([new Uint8Array(8 * 1024 * 1024 + 1)], "big.jpg", { type: "image/jpeg" }),
  );
  expect(() => validateApplication(big)).toThrow("8 MB");
  const video = valid();
  video.set("video", new File(["html"], "page.html", { type: "text/html" }));
  expect(() => validateApplication(video)).toThrow("MP4");
});
test("renamed executable or HTML cannot masquerade as a photograph", async () => {
  await expect(
    verifyFile(new File(["<html>bad</html>"], "photo.jpg", { type: "image/jpeg" })),
  ).rejects.toThrow("formato");
  await expect(verifyFile(validateApplication(valid()).photos[0])).resolves.toBeUndefined();
});

test("multiple specialties survive submission; Other requires details and unknown options are rejected", () => {
  const f = valid();
  f.append("specialties", "Baile");
  expect(validateApplication(f).specialties).toEqual(["Modelo comercial", "Baile"]);
  f.append("specialties", "Otro (especificar)");
  expect(() => validateApplication(f)).toThrow("Especifica");
  f.set("specialty_other", "Modelaje de manos");
  expect(validateApplication(f).specialtyOther).toBe("Modelaje de manos");
  f.append("specialties", "opción inexistente");
  expect(() => validateApplication(f)).toThrow("válida");
});
