import { confirmVideo } from "./video.server";
import { dbWrite } from "../db.server";
import { validateApplication, verifyFile } from "./validation";
const bucket = "ge-model-applications";
const extensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "video/mp4": "mp4",
  "video/webm": "webm",
};
export async function submitApplication(request: Request) {
  const reply = (error?: string) =>
    Response.json(error ? { error } : { ok: true }, {
      status: error ? 400 : 201,
      headers: { "Cache-Control": "no-store" },
    });
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(request.url).origin)
    return new Response("Origen no permitido", { status: 403 });
  if (Number(request.headers.get("content-length")) > 56 * 1024 * 1024)
    return reply("El envío supera el tamaño permitido.");
  let application;
  let videoPath: string | null = null;
  try {
    const form = await request.formData();
    application = validateApplication(form);
    const receipt = form.get("video_receipt");
    if (typeof receipt === "string" && receipt)
      videoPath = await confirmVideo(receipt, application.email);
    await Promise.all(application.files.map(verifyFile));
  } catch (e) {
    return reply(e instanceof Error ? e.message : "No se pudo leer el formulario.");
  }
  const db = await dbWrite();
  const hash = [
    ...new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(application.email)),
    ),
  ]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  const claim = await db.rpc(
    "ge_claim_model_application" as never,
    { contact_hash: hash } as never,
  );
  if (claim.error)
    return Response.json(
      { error: "La recepción de solicitudes no está disponible. Intenta más tarde." },
      { status: 503 },
    );
  if (!claim.data)
    return Response.json(
      { error: "Se alcanzó el límite de recepción para hoy. Intenta mañana." },
      { status: 429 },
    );
  const id = crypto.randomUUID(),
    uploaded: string[] = [];
  try {
    for (const file of application.files) {
      const path = `${id}/${crypto.randomUUID()}.${extensions[file.type]}`;
      const result = await db.storage
        .from(bucket)
        .upload(path, file, { contentType: file.type, upsert: false });
      if (result.error) throw new Error("upload");
      uploaded.push(path);
    }
    const { error } = await db.from("ge_model_applications" as never).insert({
      id,
      name: application.name,
      birth_date: application.birthDate,
      whatsapp: application.whatsapp,
      country: application.country,
      instagram: application.instagram,
      specialties: application.specialties,
      specialty_other: application.specialtyOther,
      city: application.city,
      email: application.email,
      height_cm: application.height,
      size: application.size,
      photos: uploaded.slice(0, application.photos.length),
      video: videoPath || (application.video ? uploaded.at(-1) : null),
      consented_at: new Date().toISOString(),
    } as never);
    if (error) throw new Error("save");
    return reply();
  } catch {
    if (uploaded.length) await db.storage.from(bucket).remove(uploaded);
    await db
      .from("ge_model_submission_limits" as never)
      .delete()
      .eq("contact_hash", hash)
      .eq("day", new Date().toISOString().slice(0, 10));
    return Response.json(
      { error: "No se pudo guardar la solicitud completa. Intenta más tarde." },
      { status: 503 },
    );
  }
}
export { bucket };
