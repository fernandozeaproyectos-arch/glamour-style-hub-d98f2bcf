import { dbWrite } from "../db.server";
import { verifyFile } from "./validation";
import { MAX_MODEL_VIDEO_BYTES, MODEL_VIDEO_TYPES } from "./video-limits";
const bucket = "ge-model-applications";
interface Receipt {
  path: string;
  email: string;
  size: number;
  type: string;
  expires: number;
}
async function signature(value: string) {
  const secret = process.env.ADMIN_PASSWORD;
  if (!secret) throw new Error("Configuración de recepción incompleta");
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return [
    ...new Uint8Array(
      await crypto.subtle.sign("HMAC", key, new TextEncoder().encode("model-video:" + value)),
    ),
  ]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
export async function readVideoReceipt(token: string, email: string): Promise<Receipt> {
  if (token.length > 3000) throw new Error("La autorización del video no es válida.");
  const [payload, sig, ...extra] = token.split(".");
  if (!payload || !sig || extra.length || sig !== (await signature(payload)))
    throw new Error("La autorización del video no es válida.");
  const value = JSON.parse(atob(payload)) as Receipt;
  if (
    value.email !== email ||
    value.expires < Date.now() ||
    !/^videos\/[a-f0-9-]{36}\.(mp4|webm|mov)$/.test(value.path) ||
    !MODEL_VIDEO_TYPES.includes(value.type) ||
    value.size <= 0 ||
    value.size > MAX_MODEL_VIDEO_BYTES
  )
    throw new Error("La autorización del video caducó o no corresponde a esta solicitud.");
  return value;
}
export async function prepareVideo(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return new Response(null, { status: 403, headers });
  try {
    const text = await request.text();
    if (text.length > 3000) throw new Error("Solicitud demasiado grande.");
    const input = JSON.parse(text);
    const email = String(input.email || "")
        .trim()
        .toLowerCase(),
      size = Number(input.size),
      type = String(input.type || "");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200)
      throw new Error("Completa el correo antes de subir el video.");
    if (
      !Number.isSafeInteger(size) ||
      size <= 0 ||
      size > MAX_MODEL_VIDEO_BYTES ||
      !MODEL_VIDEO_TYPES.includes(type)
    )
      throw new Error("El video debe ser MP4, MOV o WebM, de hasta 2 GB.");
    if (!/^[a-f0-9]{32}$/.test(input.prefix || ""))
      throw new Error("No se pudo verificar el formato del video.");
    const prefix = new Uint8Array(input.prefix.match(/../g).map((h: string) => parseInt(h, 16)));
    await verifyFile(new File([prefix], "video", { type }));
    const db = await dbWrite();
    const settings = await db.storage.getBucket(bucket);
    if (settings.error || Number(settings.data.file_size_limit) < MAX_MODEL_VIDEO_BYTES)
      return Response.json(
        {
          error:
            "Falta activar el límite de 2 GB en el almacenamiento. Contacta al equipo de Glamour & Estilo.",
        },
        { status: 503, headers },
      );
    const hash = [
      ...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(email))),
    ]
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    const claim = await db.rpc(
      "ge_claim_model_video_upload" as never,
      { contact_hash: hash } as never,
    );
    if (claim.error)
      return Response.json(
        { error: "Falta instalar la recepción de videos grandes." },
        { status: 503, headers },
      );
    if (!claim.data)
      return Response.json(
        { error: "Se alcanzó el límite de intentos de video de hoy." },
        { status: 429, headers },
      );
    const ext = type === "video/webm" ? "webm" : type === "video/quicktime" ? "mov" : "mp4";
    const path = `videos/${crypto.randomUUID()}.${ext}`;
    const signed = await db.storage.from(bucket).createSignedUploadUrl(path);
    if (signed.error) throw new Error("No se pudo preparar el almacenamiento del video.");
    const receipt: Receipt = { path, email, size, type, expires: Date.now() + 2 * 60 * 60 * 1000 };
    const payload = btoa(JSON.stringify(receipt));
    return Response.json(
      {
        path,
        token: signed.data.token,
        receipt: payload + "." + (await signature(payload)),
        endpoint: process.env.SUPABASE_URL + "/storage/v1/upload/resumable",
        bucket,
      },
      { headers },
    );
  } catch (e) {
    return Response.json(
      { error: e instanceof Error ? e.message : "No se pudo preparar el video." },
      { status: 400, headers },
    );
  }
}
export async function confirmVideo(token: string, email: string) {
  const receipt = await readVideoReceipt(token, email),
    db = await dbWrite();
  const result = await db.storage.from(bucket).info(receipt.path);
  if (
    result.error ||
    Number(result.data?.metadata?.size) !== receipt.size ||
    result.data?.metadata?.mimetype !== receipt.type
  )
    throw new Error("El video no terminó de subirse. Reintenta el envío.");
  const signed = await db.storage.from(bucket).createSignedUrl(receipt.path, 60);
  if (signed.error) throw new Error("No se pudo comprobar el video subido.");
  const response = await fetch(signed.data.signedUrl, {
    headers: { Range: "bytes=0-15" },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok || !response.body) throw new Error("No se pudo comprobar el video subido.");
  const reader = response.body.getReader();
  const header = new Uint8Array(16);
  let count = 0;
  try {
    while (count < 16) {
      const chunk = await reader.read();
      if (chunk.done) break;
      const slice = chunk.value.slice(0, 16 - count);
      header.set(slice, count);
      count += slice.length;
    }
  } finally {
    await reader.cancel();
  }
  await verifyFile(new File([header.slice(0, count)], "video", { type: receipt.type }));
  return receipt.path;
}
