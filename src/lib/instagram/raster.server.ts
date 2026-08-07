/**
 * Rasterizador editorial en JavaScript puro (sin navegador ni wasm).
 * Compone la fotografía, los degradados y la tipografía sobre un lienzo RGBA.
 */
import type { Path } from "opentype.js";

export interface Canvas {
  width: number;
  height: number;
  data: Uint8ClampedArray; // RGBA
}

export function createCanvas(width: number, height: number, fill = [18, 16, 14]): Canvas {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = fill[0]!;
    data[i + 1] = fill[1]!;
    data[i + 2] = fill[2]!;
    data[i + 3] = 255;
  }
  return { width, height, data };
}

export interface SourceImage {
  width: number;
  height: number;
  data: Uint8ClampedArray | Uint8Array; // RGBA
}

/**
 * Dibuja la fotografía cubriendo el lienzo (object-fit: cover) respetando el
 * punto focal y el zoom, con muestreo bilineal.
 */
export function drawCover(
  canvas: Canvas,
  img: SourceImage,
  focusX: number,
  focusY: number,
  zoom = 1,
): void {
  const scale = Math.max(canvas.width / img.width, canvas.height / img.height) * Math.max(1, zoom);
  const drawW = img.width * scale;
  const drawH = img.height * scale;
  const offsetX = (canvas.width - drawW) * (focusX / 100);
  const offsetY = (canvas.height - drawH) * (focusY / 100);

  for (let y = 0; y < canvas.height; y++) {
    const sy = Math.min(img.height - 1, Math.max(0, (y - offsetY) / scale));
    const y0 = Math.floor(sy);
    const y1 = Math.min(img.height - 1, y0 + 1);
    const fy = sy - y0;
    for (let x = 0; x < canvas.width; x++) {
      const sx = Math.min(img.width - 1, Math.max(0, (x - offsetX) / scale));
      const x0 = Math.floor(sx);
      const x1 = Math.min(img.width - 1, x0 + 1);
      const fx = sx - x0;
      const i00 = (y0 * img.width + x0) * 4;
      const i10 = (y0 * img.width + x1) * 4;
      const i01 = (y1 * img.width + x0) * 4;
      const i11 = (y1 * img.width + x1) * 4;
      const o = (y * canvas.width + x) * 4;
      for (let c = 0; c < 3; c++) {
        const top = img.data[i00 + c]! * (1 - fx) + img.data[i10 + c]! * fx;
        const bottom = img.data[i01 + c]! * (1 - fx) + img.data[i11 + c]! * fx;
        canvas.data[o + c] = top * (1 - fy) + bottom * fy;
      }
      canvas.data[o + 3] = 255;
    }
  }
}

function blend(canvas: Canvas, index: number, rgb: [number, number, number], alpha: number): void {
  if (alpha <= 0) return;
  const a = Math.min(1, alpha);
  canvas.data[index] = canvas.data[index]! * (1 - a) + rgb[0] * a;
  canvas.data[index + 1] = canvas.data[index + 1]! * (1 - a) + rgb[1] * a;
  canvas.data[index + 2] = canvas.data[index + 2]! * (1 - a) + rgb[2] * a;
}

export type GradientKind =
  | "none"
  | "subtle-bottom"
  | "subtle-top"
  | "subtle-left"
  | "subtle-right"
  | "subtle-vignette";

/** Degradados sutiles equivalentes a los del lienzo del navegador. */
export function drawOverlay(canvas: Canvas, kind: GradientKind): void {
  if (kind === "none") return;
  const ink: [number, number, number] = [10, 9, 8];
  const { width: w, height: h } = canvas;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let t = 0;
      switch (kind) {
        case "subtle-bottom":
          t = Math.max(0, 1 - (h - y) / (h * 0.52)) * 0.55;
          break;
        case "subtle-top":
          t = Math.max(0, 1 - y / (h * 0.48)) * 0.5;
          break;
        case "subtle-left":
          t = Math.max(0, 1 - x / (w * 0.55)) * 0.5;
          break;
        case "subtle-right":
          t = Math.max(0, 1 - (w - x) / (w * 0.55)) * 0.5;
          break;
        case "subtle-vignette": {
          const dx = (x - w * 0.5) / (w * 0.6);
          const dy = (y - h * 0.45) / (h * 0.45);
          const d = Math.sqrt(dx * dx + dy * dy);
          t = Math.max(0, Math.min(1, (d - 0.42) / 0.58)) * 0.42;
          break;
        }
      }
      if (t > 0) blend(canvas, (y * w + x) * 4, ink, t);
    }
  }
}

export function fillRect(
  canvas: Canvas,
  x: number,
  y: number,
  w: number,
  h: number,
  rgb: [number, number, number],
  alpha = 1,
): void {
  for (let yy = Math.max(0, Math.round(y)); yy < Math.min(canvas.height, Math.round(y + h)); yy++) {
    for (let xx = Math.max(0, Math.round(x)); xx < Math.min(canvas.width, Math.round(x + w)); xx++) {
      blend(canvas, (yy * canvas.width + xx) * 4, rgb, alpha);
    }
  }
}

type Edge = { x0: number; y0: number; x1: number; y1: number };

/** Aplana los comandos de un path de opentype en segmentos rectos. */
function flatten(path: Path): Edge[] {
  const edges: Edge[] = [];
  let cx = 0;
  let cy = 0;
  let sx = 0;
  let sy = 0;

  const line = (x: number, y: number) => {
    if (cx !== x || cy !== y) edges.push({ x0: cx, y0: cy, x1: x, y1: y });
    cx = x;
    cy = y;
  };

  for (const cmd of path.commands) {
    if (cmd.type === "M") {
      cx = cmd.x;
      cy = cmd.y;
      sx = cmd.x;
      sy = cmd.y;
    } else if (cmd.type === "L") {
      line(cmd.x, cmd.y);
    } else if (cmd.type === "Q") {
      const steps = 12;
      const x0 = cx;
      const y0 = cy;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const mt = 1 - t;
        line(
          mt * mt * x0 + 2 * mt * t * cmd.x1 + t * t * cmd.x,
          mt * mt * y0 + 2 * mt * t * cmd.y1 + t * t * cmd.y,
        );
      }
    } else if (cmd.type === "C") {
      const steps = 16;
      const x0 = cx;
      const y0 = cy;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const mt = 1 - t;
        line(
          mt * mt * mt * x0 + 3 * mt * mt * t * cmd.x1 + 3 * mt * t * t * cmd.x2 + t * t * t * cmd.x,
          mt * mt * mt * y0 + 3 * mt * mt * t * cmd.y1 + 3 * mt * t * t * cmd.y2 + t * t * t * cmd.y,
        );
      }
    } else if (cmd.type === "Z") {
      line(sx, sy);
    }
  }
  return edges;
}

const SUBSAMPLES = 4;

/** Rellena un path (regla non-zero) con antialiasing por submuestreo de líneas. */
export function fillPath(
  canvas: Canvas,
  path: Path,
  rgb: [number, number, number],
  alpha = 1,
): void {
  const edges = flatten(path).filter((e) => e.y0 !== e.y1);
  if (!edges.length) return;

  let minY = Infinity;
  let maxY = -Infinity;
  for (const e of edges) {
    minY = Math.min(minY, e.y0, e.y1);
    maxY = Math.max(maxY, e.y0, e.y1);
  }
  const yStart = Math.max(0, Math.floor(minY));
  const yEnd = Math.min(canvas.height - 1, Math.ceil(maxY));
  if (yEnd < yStart) return;

  const coverage = new Float32Array(canvas.width);
  const crossings: { x: number; dir: number }[] = [];

  for (let py = yStart; py <= yEnd; py++) {
    coverage.fill(0);
    for (let s = 0; s < SUBSAMPLES; s++) {
      const sy = py + (s + 0.5) / SUBSAMPLES;
      crossings.length = 0;
      for (const e of edges) {
        const yTop = Math.min(e.y0, e.y1);
        const yBottom = Math.max(e.y0, e.y1);
        if (sy < yTop || sy >= yBottom) continue;
        const t = (sy - e.y0) / (e.y1 - e.y0);
        crossings.push({ x: e.x0 + t * (e.x1 - e.x0), dir: e.y1 > e.y0 ? 1 : -1 });
      }
      if (crossings.length < 2) continue;
      crossings.sort((a, b) => a.x - b.x);

      let winding = 0;
      for (let i = 0; i < crossings.length - 1; i++) {
        winding += crossings[i]!.dir;
        if (winding === 0) continue;
        const xa = crossings[i]!.x;
        const xb = crossings[i + 1]!.x;
        const left = Math.max(0, xa);
        const right = Math.min(canvas.width, xb);
        if (right <= left) continue;
        const firstPx = Math.floor(left);
        const lastPx = Math.ceil(right) - 1;
        for (let px = firstPx; px <= lastPx; px++) {
          const covered = Math.min(px + 1, right) - Math.max(px, left);
          if (covered > 0) coverage[px] = (coverage[px] ?? 0) + covered / SUBSAMPLES;
        }
      }
    }
    const row = py * canvas.width * 4;
    for (let px = 0; px < canvas.width; px++) {
      const c = coverage[px]!;
      if (c > 0.002) blend(canvas, row + px * 4, rgb, Math.min(1, c) * alpha);
    }
  }
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  return [
    parseInt(full.slice(0, 2), 16) || 0,
    parseInt(full.slice(2, 4), 16) || 0,
    parseInt(full.slice(4, 6), 16) || 0,
  ];
}

/** Luminancia media (0-1) de una región del lienzo. */
export function regionLuminance(
  canvas: Canvas,
  x: number,
  y: number,
  w: number,
  h: number,
): number {
  const x0 = Math.max(0, Math.floor(x));
  const y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(canvas.width, Math.ceil(x + w));
  const y1 = Math.min(canvas.height, Math.ceil(y + h));
  let sum = 0;
  let n = 0;
  for (let yy = y0; yy < y1; yy += 3) {
    for (let xx = x0; xx < x1; xx += 3) {
      const i = (yy * canvas.width + xx) * 4;
      sum += (0.2126 * canvas.data[i]! + 0.7152 * canvas.data[i + 1]! + 0.0722 * canvas.data[i + 2]!) / 255;
      n++;
    }
  }
  return n ? sum / n : 0.5;
}

/**
 * Velo suave (bordes difuminados) para garantizar legibilidad del texto
 * sin alterar la lectura de la fotografía.
 */
export function drawScrim(
  canvas: Canvas,
  x: number,
  y: number,
  w: number,
  h: number,
  rgb: [number, number, number],
  alpha: number,
  feather = 140,
): void {
  const x0 = Math.max(0, Math.floor(x - feather));
  const y0 = Math.max(0, Math.floor(y - feather));
  const x1 = Math.min(canvas.width, Math.ceil(x + w + feather));
  const y1 = Math.min(canvas.height, Math.ceil(y + h + feather));
  for (let yy = y0; yy < y1; yy++) {
    const dy = yy < y ? (y - yy) / feather : yy > y + h ? (yy - (y + h)) / feather : 0;
    for (let xx = x0; xx < x1; xx++) {
      const dx = xx < x ? (x - xx) / feather : xx > x + w ? (xx - (x + w)) / feather : 0;
      const d = Math.min(1, Math.sqrt(dx * dx + dy * dy));
      const a = alpha * (1 - d) * (1 - d);
      if (a > 0.004) blend(canvas, (yy * canvas.width + xx) * 4, rgb, a);
    }
  }
}
