import { Upload } from "tus-js-client";
import { MAX_MODEL_VIDEO_BYTES, MODEL_VIDEO_TYPES } from "./video-limits";
export async function uploadModelVideo(
  file: File,
  email: string,
  progress: (percent: number) => void,
) {
  if (file.size > MAX_MODEL_VIDEO_BYTES || !MODEL_VIDEO_TYPES.includes(file.type))
    throw new Error("El video debe ser MP4, MOV o WebM, de hasta 2 GB.");
  const prefix = [...new Uint8Array(await file.slice(0, 16).arrayBuffer())]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  const r = await fetch("/api/public/modelos-video", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, size: file.size, type: file.type, prefix }),
  });
  const prepared = await r.json();
  if (!r.ok) throw new Error(prepared.error || "No se pudo preparar el video.");
  await new Promise<void>((resolve, reject) => {
    const upload = new Upload(file, {
      endpoint: prepared.endpoint,
      headers: { "x-signature": prepared.token },
      chunkSize: 6 * 1024 * 1024,
      retryDelays: [0, 3000, 5000, 10000, 20000],
      uploadDataDuringCreation: true,
      removeFingerprintOnSuccess: true,
      metadata: {
        bucketName: prepared.bucket,
        objectName: prepared.path,
        contentType: file.type,
        cacheControl: "3600",
      },
      onProgress: (sent, total) => progress(Math.floor((sent / total) * 100)),
      onSuccess: () => resolve(),
      onError: () =>
        reject(
          new Error(
            "No se completó la subida del video. Comprueba tu conexión y vuelve a intentarlo.",
          ),
        ),
    });
    upload.start();
  });
  return prepared.receipt as string;
}
