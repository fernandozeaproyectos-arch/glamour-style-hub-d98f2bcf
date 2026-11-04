import { ageOnDate } from "./birth-date";
import { MODEL_SPECIALTIES, OTHER_SPECIALTY } from "./specialties";
export function validateApplication(form: FormData) {
  const text = (key: string, max: number) =>
    String(form.get(key) || "")
      .trim()
      .slice(0, max);
  const name = text("name", 120),
    country = text("country", 100),
    city = text("city", 120),
    size = text("size", 40);
  const specialties = [...new Set(form.getAll("specialties").map(String))];
  if (
    !specialties.length ||
    specialties.some((value) => !(MODEL_SPECIALTIES as readonly string[]).includes(value))
  )
    throw new Error("Selecciona al menos una especialidad válida.");
  const specialtyOther = specialties.includes(OTHER_SPECIALTY)
    ? text("specialty_other", 200)
    : null;
  if (specialties.includes(OTHER_SPECIALTY) && !specialtyOther)
    throw new Error("Especifica tu otra especialidad.");
  const birthDate = text("birth_date", 10) || null;
  if (birthDate && ageOnDate(birthDate) === null)
    throw new Error("Indica una fecha de nacimiento válida, que no sea futura.");
  const rawWhatsapp = text("whatsapp", 60);
  if (!/^\+[\d\s().-]+$/.test(rawWhatsapp))
    throw new Error("Indica tu WhatsApp con código de país, por ejemplo +52 477 123 4567.");
  const whatsapp = "+" + rawWhatsapp.slice(1).replace(/\D/g, "");
  if (!/^\+[1-9]\d{7,14}$/.test(whatsapp))
    throw new Error("Revisa el número de WhatsApp y su código de país.");
  const instagram = text("instagram", 100).replace(/^@/, "");
  if (!/^[a-zA-Z0-9._]{1,30}$/.test(instagram))
    throw new Error(
      "Indica tu usuario de Instagram, por ejemplo @tuusuario, sin enlaces ni espacios.",
    );
  const email = text("email", 200).toLowerCase(),
    height = Number(form.get("height"));
  if (!name || !country || !city || !size || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    throw new Error("Completa nombre, país, ciudad, talla y correo de contacto.");
  if (!Number.isFinite(height) || height < 80 || height > 250)
    throw new Error("Indica tu estatura en centímetros, entre 80 y 250.");
  if (form.get("consent") !== "on")
    throw new Error("Necesitamos tu autorización para revisar la solicitud y contactarte.");
  const photos = form.getAll("photos").filter((v): v is File => v instanceof File && v.size > 0);
  if (photos.length < 4 || photos.length > 8)
    throw new Error("Adjunta entre cuatro y ocho fotografías.");
  for (const photo of photos)
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(photo.type) ||
      photo.size > 8 * 1024 * 1024
    )
      throw new Error("Cada foto debe ser JPG, PNG o WebP y pesar como máximo 8 MB.");
  const raw = form.get("video"),
    video = raw instanceof File && raw.size ? raw : null;
  if (video && (!["video/mp4", "video/webm"].includes(video.type) || video.size > 25 * 1024 * 1024))
    throw new Error("El video opcional debe ser MP4 o WebM, de hasta 25 MB.");
  const files = [...photos, ...(video ? [video] : [])];
  if (files.reduce((n, file) => n + file.size, 0) > 55 * 1024 * 1024)
    throw new Error("El envío completo no debe superar 55 MB.");
  return {
    name,
    birthDate,
    whatsapp,
    country,
    instagram,
    specialties,
    specialtyOther,
    city,
    size,
    email,
    height,
    photos,
    video,
    files,
  };
}
export async function verifyFile(file: File) {
  const b = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const ascii = (start: number, end: number) => String.fromCharCode(...b.slice(start, end));
  const valid =
    file.type === "image/jpeg"
      ? b[0] === 255 && b[1] === 216 && b[2] === 255
      : file.type === "image/png"
        ? [137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => b[i] === v)
        : file.type === "image/webp"
          ? ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP"
          : file.type === "video/mp4" || file.type === "video/quicktime"
            ? ascii(4, 8) === "ftyp"
            : file.type === "video/webm"
              ? [26, 69, 223, 163].every((v, i) => b[i] === v)
              : false;
  if (!valid)
    throw new Error(
      "Uno de los archivos no coincide con su formato. Selecciona fotografías o un video válidos.",
    );
}
