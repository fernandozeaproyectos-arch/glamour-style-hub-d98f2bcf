/** Own 1200x630 JPEG preview: resize the photograph without cropping or adding text. */
export async function shareJpeg(bytes: Uint8Array, type: string): Promise<Uint8Array> {
  const jpeg = await import("jpeg-js");
  let width: number, height: number;
  let channels: number;
  let data: Uint8Array | Uint16Array | Uint8ClampedArray;
  let palette: number[][] | undefined;
  let depth = 8;
  if (type === "image/jpeg") {
    const photo = jpeg.decode(bytes, {
      useTArray: true,
      tolerantDecoding: false,
      maxResolutionInMP: 8,
      maxMemoryUsageInMB: 64,
    });
    width = photo.width;
    height = photo.height;
    data = photo.data;
    channels = 4;
  } else {
    const png = (await import("fast-png")).decode(bytes, { checkCrc: true });
    width = png.width;
    height = png.height;
    data = png.data;
    channels = png.channels;
    palette = png.palette;
    depth = png.depth;
  }
  const canvas = new Uint8Array(1200 * 630 * 4);
  for (let i = 0; i < canvas.length; i += 4) {
    canvas[i] = 18;
    canvas[i + 1] = 18;
    canvas[i + 2] = 18;
    canvas[i + 3] = 255;
  }
  const scale = Math.min(1200 / width, 630 / height),
    w = Math.max(1, Math.round(width * scale)),
    h = Math.max(1, Math.round(height * scale));
  const left = Math.floor((1200 - w) / 2),
    top = Math.floor((630 - h) / 2);
  const max = 2 ** depth - 1;
  const value = (v: number) => Math.round((v / max) * 255);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const input =
        (Math.min(height - 1, Math.floor(y / scale)) * width +
          Math.min(width - 1, Math.floor(x / scale))) *
        channels;
      const target = ((y + top) * 1200 + x + left) * 4;
      const indexed = palette?.[data[input]];
      const r = indexed ? indexed[0] : value(data[input]),
        g = indexed ? indexed[1] : channels < 3 ? r : value(data[input + 1]),
        b = indexed ? indexed[2] : channels < 3 ? r : value(data[input + 2]);
      const alpha =
        (indexed?.[3] ??
          (channels === 2
            ? value(data[input + 1])
            : channels === 4
              ? value(data[input + 3])
              : 255)) / 255;
      canvas[target] = Math.round(r * alpha + 18 * (1 - alpha));
      canvas[target + 1] = Math.round(g * alpha + 18 * (1 - alpha));
      canvas[target + 2] = Math.round(b * alpha + 18 * (1 - alpha));
    }
  let result: Uint8Array = new Uint8Array();
  for (const quality of [78, 65, 50]) {
    result = new Uint8Array(jpeg.encode({ width: 1200, height: 630, data: canvas }, quality).data);
    if (result.length < 300_000) break;
  }
  return result;
}
