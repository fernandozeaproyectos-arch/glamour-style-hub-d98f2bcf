import type { Font } from "opentype.js";
// Use the explicit ESM build in both Vite development and the edge bundle.
import { parse } from "opentype.js/dist/opentype.mjs";
import jpeg from "jpeg-js";
const { decode: decodeJpeg, encode } = jpeg;
import { decode as decodePng } from "fast-png";
import { fetchPublic } from "../agenda/transport.server";

let fontPromise: Promise<Font> | undefined;
async function font() {
  return (fontPromise ??= fetch("https://glamouryestilo.com/fonts/CormorantGaramond.ttf", {
    signal: AbortSignal.timeout(12000),
  })
    .then(async (r) => {
      if (!r.ok) throw new Error("No se pudo cargar la tipografía de Instagram");
      return parse(await r.arrayBuffer());
    })
    .catch((e) => {
      fontPromise = undefined;
      throw e;
    }));
}
type Raster = { width: number; height: number; data: Uint8Array };
export async function photoBytes(url: string) {
  // Published covers may use their verified source's CDN. Keep public-URL and
  // same-image-host redirect checks instead of requiring our own website host.
  const r = await fetchPublic(url, url, 15000);
  if (!r.ok) throw new Error(`Portada no disponible: HTTP ${r.status}`);
  const mime = r.headers.get("content-type")?.split(";")[0];
  if (!["image/jpeg", "image/png"].includes(mime || ""))
    throw new Error("La portada debe ser JPEG o PNG para Instagram");
  if (Number(r.headers.get("content-length") || 0) > 8 * 1024 * 1024)
    throw new Error("Portada mayor de 8 MB");
  const reader = r.body?.getReader();
  if (!reader) throw new Error("Portada vacía");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 8 * 1024 * 1024) throw new Error("Portada mayor de 8 MB");
      chunks.push(value);
    }
  } finally {
    await reader.cancel();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const c of chunks) {
    bytes.set(c, offset);
    offset += c.length;
  }
  return bytes;
}
function decode(bytes: Uint8Array): Raster {
  if (bytes[0] === 0xff && bytes[1] === 0xd8)
    return decodeJpeg(bytes, { useTArray: true, maxResolutionInMP: 20, maxMemoryUsageInMB: 128 });
  // Check dimensions before allocating a PNG decoder buffer.
  if (bytes.length < 24 || bytes[0] !== 137 || bytes[1] !== 80)
    throw new Error("Imagen no reconocida");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(16) * view.getUint32(20) > 20_000_000)
    throw new Error("Portada con demasiados píxeles");
  const p = decodePng(bytes);
  if (p.depth !== 8 || p.palette) throw new Error("PNG no compatible; utiliza una portada RGB");
  const data = new Uint8Array(p.width * p.height * 4);
  for (let i = 0; i < p.width * p.height; i++) {
    const from = i * p.channels,
      to = i * 4;
    const gray = p.channels < 3;
    data[to] = p.data[from];
    data[to + 1] = p.data[from + (gray ? 0 : 1)];
    data[to + 2] = p.data[from + (gray ? 0 : 2)];
    data[to + 3] = p.channels === 2 || p.channels === 4 ? p.data[from + p.channels - 1] : 255;
  }
  return { width: p.width, height: p.height, data };
}
function background(w: number, h: number): Raster {
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const t = y / h;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      data[i] = Math.round(14 * (1 - t));
      data[i + 1] = Math.round(11 * (1 - t));
      data[i + 2] = Math.round(5 * (1 - t));
      data[i + 3] = 255;
    }
  }
  return { width: w, height: h, data };
}
/** Contain the complete photograph; never crop the original cover. */
function contain(dst: Raster, src: Raster, areaHeight: number) {
  const scale = Math.min(dst.width / src.width, areaHeight / src.height),
    w = Math.max(1, Math.round(src.width * scale)),
    h = Math.max(1, Math.round(src.height * scale));
  const ox = Math.floor((dst.width - w) / 2),
    oy = Math.floor((areaHeight - h) / 2);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const sx = (x + 0.5) / scale - 0.5,
        sy = (y + 0.5) / scale - 0.5;
      const x0 = Math.max(0, Math.min(src.width - 1, Math.floor(sx))),
        y0 = Math.max(0, Math.min(src.height - 1, Math.floor(sy)));
      const x1 = Math.min(src.width - 1, x0 + 1),
        y1 = Math.min(src.height - 1, y0 + 1),
        fx = Math.max(0, sx - x0),
        fy = Math.max(0, sy - y0),
        di = ((oy + y) * dst.width + ox + x) * 4;
      for (let c = 0; c < 3; c++) {
        const sample = (xx: number, yy: number) => {
          const i = (yy * src.width + xx) * 4;
          return (src.data[i + c] * src.data[i + 3]) / 255;
        };
        dst.data[di + c] = Math.round(
          (sample(x0, y0) * (1 - fx) + sample(x1, y0) * fx) * (1 - fy) +
            (sample(x0, y1) * (1 - fx) + sample(x1, y1) * fx) * fy,
        );
      }
    }
}
type Point = [number, number];
/** Scan-convert OpenType outlines on the server, with subpixel coverage and gold shading. */
function drawText(dst: Raster, f: Font, text: string, x: number, baseline: number, size: number) {
  const contours: Point[][] = [];
  let points: Point[] = [],
    last: Point = [0, 0];
  const add = (p: Point) => {
    points.push(p);
    last = p;
  };
  for (const c of f.getPath(text, x, baseline, size).commands) {
    if (c.type === "M") {
      if (points.length) contours.push(points);
      points = [];
      add([c.x, c.y]);
    } else if (c.type === "L") add([c.x, c.y]);
    else if (c.type === "Q") {
      const [ax, ay] = last;
      for (let k = 1; k <= 10; k++) {
        const t = k / 10,
          s = 1 - t;
        add([
          s * s * ax + 2 * s * t * c.x1 + t * t * c.x,
          s * s * ay + 2 * s * t * c.y1 + t * t * c.y,
        ]);
      }
    } else if (c.type === "C") {
      const [ax, ay] = last;
      for (let k = 1; k <= 12; k++) {
        const t = k / 12,
          s = 1 - t;
        add([
          s * s * s * ax + 3 * s * s * t * c.x1 + 3 * s * t * t * c.x2 + t * t * t * c.x,
          s * s * s * ay + 3 * s * s * t * c.y1 + 3 * s * t * t * c.y2 + t * t * t * c.y,
        ]);
      }
    } else if (c.type === "Z") {
      if (points.length) contours.push(points);
      points = [];
    }
  }
  if (points.length) contours.push(points);
  const edges = contours.flatMap((p) =>
    p.map((a, i) => [a, p[(i + 1) % p.length]] as [Point, Point]),
  );
  const ys = contours.flatMap((p) => p.map((v) => v[1]));
  if (!ys.length) return;
  const top = Math.max(0, Math.floor(Math.min(...ys))),
    bottom = Math.min(dst.height - 1, Math.ceil(Math.max(...ys)));
  for (let y = top; y <= bottom; y++) {
    const coverage = new Float32Array(dst.width);
    for (const sub of [0.25, 0.75]) {
      const yy = y + sub,
        xs = edges
          .filter(([a, b]) => (a[1] <= yy && b[1] > yy) || (b[1] <= yy && a[1] > yy))
          .map(([a, b]) => a[0] + ((yy - a[1]) * (b[0] - a[0])) / (b[1] - a[1]))
          .sort((a, b) => a - b);
      for (let j = 0; j + 1 < xs.length; j += 2)
        for (
          let xx = Math.max(0, Math.floor(xs[j]));
          xx < Math.min(dst.width, Math.ceil(xs[j + 1]));
          xx++
        ) {
          coverage[xx] += Math.max(0, Math.min(xx + 1, xs[j + 1]) - Math.max(xx, xs[j])) * 0.5;
        }
    }
    for (let x = 0; x < dst.width; x++) {
      const alpha = Math.min(1, coverage[x]);
      if (!alpha) continue;
      const t = (y - top) / Math.max(1, bottom - top),
        color = [243 - 44 * t, 223 - 69 * t, 150 - 108 * t],
        i = (y * dst.width + x) * 4;
      for (let c = 0; c < 3; c++)
        dst.data[i + c] = Math.round(dst.data[i + c] * (1 - alpha) + color[c] * alpha);
    }
  }
}
function wrap(f: Font, text: string, size: number, width: number) {
  const words = text.replace(/\s+/g, " ").trim().split(" "),
    lines: string[] = [];
  let line = "";
  for (const original of words) {
    const parts: string[] = [];
    let part = "";
    for (const ch of original) {
      if (part && f.getAdvanceWidth(part + ch, size) > width) {
        parts.push(part);
        part = "";
      }
      part += ch;
    }
    if (part) parts.push(part);
    for (const word of parts) {
      const next = line ? line + " " + word : word;
      if (line && f.getAdvanceWidth(next, size) > width) {
        lines.push(line);
        line = word;
      } else line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}
export async function renderInstagramCard(
  bytes: Uint8Array,
  title: string,
  kind: "feed" | "story",
  providedFont?: Font,
) {
  const f = providedFont || (await font()),
    h = kind === "feed" ? 1350 : 1920,
    photoHeight = kind === "feed" ? 700 : 1080;
  (f as Font & { variation?: { set: (coords: Record<string, number>) => void } }).variation?.set({
    wght: 600,
  });
  const dst = background(1080, h);
  contain(dst, decode(bytes), photoHeight);
  let size = kind === "feed" ? 76 : 82,
    lines = wrap(f, title.slice(0, 300), size, 940);
  const available = h - photoHeight - (kind === "feed" ? 185 : 325);
  while (size > 32 && lines.length * size * 1.05 > available) {
    size -= 2;
    lines = wrap(f, title.slice(0, 300), size, 940);
  }
  const textHeight = lines.length * size * 1.05,
    start = photoHeight + 45 + Math.max(0, (available - textHeight) / 2) + size * 0.8;
  lines.forEach((line, i) =>
    drawText(
      dst,
      f,
      line,
      (1080 - f.getAdvanceWidth(line, size)) / 2,
      start + i * size * 1.05,
      size,
    ),
  );
  const site = "glamouryestilo.com",
    siteSize = 36;
  drawText(
    dst,
    f,
    site,
    (1080 - f.getAdvanceWidth(site, siteSize)) / 2,
    h - (kind === "feed" ? 48 : 195),
    siteSize,
  );
  return new Uint8Array(encode(dst, 90).data);
}
