import { rasterType } from "./policy";
/** Validate pixels for JPEG/PNG and bounded WebP structure before persisting bytes. */
export async function validateRaster(bytes: Uint8Array) {
  const type = rasterType(bytes);
  let width = 0,
    height = 0;
  if (type === "image/jpeg") {
    const { decode } = await import("jpeg-js");
    try {
      const image = decode(bytes, {
        useTArray: true,
        tolerantDecoding: false,
        maxResolutionInMP: 8,
        maxMemoryUsageInMB: 64,
      });
      width = image.width;
      height = image.height;
    } catch {
      throw new Error("cover-image-decode-failed");
    }
  } else if (type === "image/png") {
    if (bytes.length < 33) throw new Error("cover-image-decode-failed");
    const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    width = header.getUint32(16);
    height = header.getUint32(20);
    if (!width || !height || width * height > 8_000_000)
      throw new Error("cover-image-dimensions-invalid");
    try {
      const { decode } = await import("fast-png");
      decode(bytes, { checkCrc: true });
    } catch {
      throw new Error("cover-image-decode-failed");
    }
  } else if (type === "image/webp") {
    // The runtime has no WebP decoder. Reject rather than claim a signature proves valid pixels.
    throw new Error("cover-webp-needs-jpeg-or-png");
  } else throw new Error("cover-not-a-raster-photo");
  if (width < 320 || height < 180 || width * height > 8_000_000)
    throw new Error("cover-image-dimensions-invalid");
  return { width, height };
}
