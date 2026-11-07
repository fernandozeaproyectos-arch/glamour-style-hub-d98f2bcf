import { expect, test } from "bun:test";
import { validateApplication, verifyFile } from "../src/lib/v2/talent/validation";
function valid() {
  const f = new FormData();
  for (const [k, v] of Object.entries({
    name: "Modelo de prueba",
    birth_date: "2000-01-15",
    whatsapp: "+52 477 123 4567",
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

test("birth date rejects impossible and future dates", () => {
  const f = valid();
  f.set("birth_date", "2025-02-30");
  expect(() => validateApplication(f)).toThrow("nacimiento");
  f.set("birth_date", "2099-01-01");
  expect(() => validateApplication(f)).toThrow("nacimiento");
});

test("age changes on birthday using the Bogotá calendar", async () => {
  const { ageOnDate, bogotaDate } = await import("../src/lib/v2/talent/birth-date");
  expect(ageOnDate("2000-11-05", "2026-11-04")).toBe(25);
  expect(ageOnDate("2000-11-05", "2026-11-05")).toBe(26);
  expect(bogotaDate(new Date("2026-11-05T02:00:00Z"))).toBe("2026-11-04");
});

test("birth date is optional; WhatsApp is mandatory and normalized with country code", () => {
  const f = valid();
  f.delete("birth_date");
  const result = validateApplication(f);
  expect(result.birthDate).toBeNull();
  expect(result.whatsapp).toBe("+524771234567");
  f.delete("whatsapp");
  expect(() => validateApplication(f)).toThrow("WhatsApp");
  f.set("whatsapp", "4771234567");
  expect(() => validateApplication(f)).toThrow("código");
});

test("phone country selector joins Mexico, Colombia and other country prefixes correctly", async () => {
  const { whatsappNumber } = await import("../src/lib/v2/talent/phone-countries");
  expect(whatsappNumber("477 123 4567", "MX")).toBe("+524771234567");
  expect(whatsappNumber("3001234567", "CO")).toBe("+573001234567");
  expect(whatsappNumber("791234567", "OTHER", "+41")).toBe("+41791234567");
  expect(() => whatsappNumber("3001234567", "unknown")).toThrow("Selecciona");
  expect(() => whatsappNumber("+573001234567", "CO")).toThrow("solo el número");
});
