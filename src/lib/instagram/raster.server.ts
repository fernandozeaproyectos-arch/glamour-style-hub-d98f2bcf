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

/* ────────────────────────────────────────────────────────────────────────────
   Primitivas adicionales: degradados de marca, rectángulos redondeados,
   polígonos, imágenes enmarcadas y detección de costuras de collage.
   ──────────────────────────────────────────────────────────────────────────── */

/** Degradado vertical de dos colores sobre todo el lienzo. */
export function fillVerticalGradient(
  canvas: Canvas,
  from: [number, number, number],
  to: [number, number, number],
): void {
  for (let y = 0; y < canvas.height; y++) {
    const t = canvas.height > 1 ? y / (canvas.height - 1) : 0;
    const rgb: [number, number, number] = [
      from[0] + (to[0] - from[0]) * t,
      from[1] + (to[1] - from[1]) * t,
      from[2] + (to[2] - from[2]) * t,
    ];
    const row = y * canvas.width * 4;
    for (let x = 0; x < canvas.width; x++) {
      canvas.data[row + x * 4] = rgb[0];
      canvas.data[row + x * 4 + 1] = rgb[1];
      canvas.data[row + x * 4 + 2] = rgb[2];
      canvas.data[row + x * 4 + 3] = 255;
    }
  }
}

/** Cobertura (0-1) de un píxel dentro de un rectángulo de esquinas redondeadas. */
function roundedCoverage(
  px: number,
  py: number,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): number {
  const cx = px + 0.5;
  const cy = py + 0.5;
  if (cx < x - 1 || cx > x + w + 1 || cy < y - 1 || cy > y + h + 1) return 0;
  const rr = Math.max(0, Math.min(r, Math.min(w, h) / 2));
  const nx = Math.min(Math.max(cx, x + rr), x + w - rr);
  const ny = Math.min(Math.max(cy, y + rr), y + h - rr);
  const dx = cx - nx;
  const dy = cy - ny;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const inside =
    cx >= x - 0.5 && cx <= x + w + 0.5 && cy >= y - 0.5 && cy <= y + h + 0.5 ? 1 : 0;
  if (!inside) return 0;
  if (dist <= rr - 0.5) return 1;
  if (dist >= rr + 0.5) return dist > rr ? 0 : 1;
  return Math.max(0, Math.min(1, rr + 0.5 - dist));
}

export function fillRoundedRect(
  canvas: Canvas,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  rgb: [number, number, number],
  alpha = 1,
): void {
  const x0 = Math.max(0, Math.floor(x - 1));
  const y0 = Math.max(0, Math.floor(y - 1));
  const x1 = Math.min(canvas.width, Math.ceil(x + w + 1));
  const y1 = Math.min(canvas.height, Math.ceil(y + h + 1));
  for (let yy = y0; yy < y1; yy++) {
    for (let xx = x0; xx < x1; xx++) {
      const c = roundedCoverage(xx, yy, x, y, w, h, radius);
      if (c > 0.002) blend(canvas, (yy * canvas.width + xx) * 4, rgb, c * alpha);
    }
  }
}

/** Polígono convexo o simple (regla par-impar) con antialiasing sencillo. */
export function fillPolygon(
  canvas: Canvas,
  points: [number, number][],
  rgb: [number, number, number],
  alpha = 1,
): void {
  if (points.length < 3) return;
  const ys = points.map((p) => p[1]);
  const yStart = Math.max(0, Math.floor(Math.min(...ys)));
  const yEnd = Math.min(canvas.height - 1, Math.ceil(Math.max(...ys)));
  const sub = 4;
  const coverage = new Float32Array(canvas.width);
  for (let py = yStart; py <= yEnd; py++) {
    coverage.fill(0);
    for (let s = 0; s < sub; s++) {
      const sy = py + (s + 0.5) / sub;
      const xs: number[] = [];
      for (let i = 0; i < points.length; i++) {
        const a = points[i]!;
        const b = points[(i + 1) % points.length]!;
        if (a[1] === b[1]) continue;
        const top = Math.min(a[1], b[1]);
        const bottom = Math.max(a[1], b[1]);
        if (sy < top || sy >= bottom) continue;
        xs.push(a[0] + ((sy - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
      }
      xs.sort((m, n) => m - n);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        const left = Math.max(0, xs[i]!);
        const right = Math.min(canvas.width, xs[i + 1]!);
        for (let px = Math.floor(left); px < Math.ceil(right); px++) {
          const covered = Math.min(px + 1, right) - Math.max(px, left);
          if (covered > 0) coverage[px] = (coverage[px] ?? 0) + covered / sub;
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

/**
 * Dibuja una imagen dentro de un rectángulo de esquinas redondeadas
 * (object-fit: cover con punto focal), sin alterar el resto del lienzo.
 */
export function drawImageRounded(
  canvas: Canvas,
  img: SourceImage,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  focusX = 50,
  focusY = 45,
): void {
  const scale = Math.max(w / img.width, h / img.height);
  const drawW = img.width * scale;
  const drawH = img.height * scale;
  const offX = x + (w - drawW) * (focusX / 100);
  const offY = y + (h - drawH) * (focusY / 100);

  const x0 = Math.max(0, Math.floor(x - 1));
  const y0 = Math.max(0, Math.floor(y - 1));
  const x1 = Math.min(canvas.width, Math.ceil(x + w + 1));
  const y1 = Math.min(canvas.height, Math.ceil(y + h + 1));

  for (let yy = y0; yy < y1; yy++) {
    const sy = Math.min(img.height - 1, Math.max(0, (yy - offY) / scale));
    const sy0 = Math.floor(sy);
    const sy1 = Math.min(img.height - 1, sy0 + 1);
    const fy = sy - sy0;
    for (let xx = x0; xx < x1; xx++) {
      const cov = roundedCoverage(xx, yy, x, y, w, h, radius);
      if (cov <= 0.002) continue;
      const sx = Math.min(img.width - 1, Math.max(0, (xx - offX) / scale));
      const sx0 = Math.floor(sx);
      const sx1 = Math.min(img.width - 1, sx0 + 1);
      const fx = sx - sx0;
      const i00 = (sy0 * img.width + sx0) * 4;
      const i10 = (sy0 * img.width + sx1) * 4;
      const i01 = (sy1 * img.width + sx0) * 4;
      const i11 = (sy1 * img.width + sx1) * 4;
      const rgb: [number, number, number] = [0, 0, 0];
      for (let c = 0; c < 3; c++) {
        const top = Number(img.data[i00 + c]) * (1 - fx) + Number(img.data[i10 + c]) * fx;
        const bottom = Number(img.data[i01 + c]) * (1 - fx) + Number(img.data[i11 + c]) * fx;
        rgb[c] = top * (1 - fy) + bottom * fy;
      }
      blend(canvas, (yy * canvas.width + xx) * 4, rgb, cov);
    }
  }
}

export interface Seam {
  axis: "vertical" | "horizontal";
  position: number;
}

/**
 * Detecta la línea divisoria de un collage/split: una columna o fila con un
 * salto de color muy alto y sostenido. Devuelve null si la foto es única.
 */
export function detectSeam(canvas: Canvas): Seam | null {
  const { width: w, height: h } = canvas;

  const scoreColumn = (x: number): number => {
    let sum = 0;
    let n = 0;
    for (let y = Math.floor(h * 0.1); y < h * 0.9; y += 4) {
      const a = (y * w + Math.max(0, x - 4)) * 4;
      const b = (y * w + Math.min(w - 1, x + 4)) * 4;
      sum +=
        (Math.abs(canvas.data[a]! - canvas.data[b]!) +
          Math.abs(canvas.data[a + 1]! - canvas.data[b + 1]!) +
          Math.abs(canvas.data[a + 2]! - canvas.data[b + 2]!)) /
        3;
      n++;
    }
    return n ? sum / n : 0;
  };

  const scoreRow = (y: number): number => {
    let sum = 0;
    let n = 0;
    for (let x = Math.floor(w * 0.1); x < w * 0.9; x += 4) {
      const a = (Math.max(0, y - 4) * w + x) * 4;
      const b = (Math.min(h - 1, y + 4) * w + x) * 4;
      sum +=
        (Math.abs(canvas.data[a]! - canvas.data[b]!) +
          Math.abs(canvas.data[a + 1]! - canvas.data[b + 1]!) +
          Math.abs(canvas.data[a + 2]! - canvas.data[b + 2]!)) /
        3;
      n++;
    }
    return n ? sum / n : 0;
  };

  let best: Seam | null = null;
  let bestScore = 0;
  let colBaseline = 0;
  let colSamples = 0;
  for (let x = Math.floor(w * 0.25); x < w * 0.75; x += 2) {
    const s = scoreColumn(x);
    colBaseline += s;
    colSamples++;
    if (s > bestScore) {
      bestScore = s;
      best = { axis: "vertical", position: x };
    }
  }
  let rowBaseline = 0;
  let rowSamples = 0;
  let bestRowScore = 0;
  let bestRow: Seam | null = null;
  for (let y = Math.floor(h * 0.25); y < h * 0.75; y += 2) {
    const s = scoreRow(y);
    rowBaseline += s;
    rowSamples++;
    if (s > bestRowScore) {
      bestRowScore = s;
      bestRow = { axis: "horizontal", position: y };
    }
  }

  const colAvg = colSamples ? colBaseline / colSamples : 0;
  const rowAvg = rowSamples ? rowBaseline / rowSamples : 0;
  const colStrong = best && bestScore > 55 && bestScore > colAvg * 2.4;
  const rowStrong = bestRow && bestRowScore > 55 && bestRowScore > rowAvg * 2.4;

  if (colStrong && (!rowStrong || bestScore >= bestRowScore)) return best;
  if (rowStrong) return bestRow;
  return null;
}

/**
 * "Densidad visual" (0-1) de una región: gradiente medio. Los rostros, manos y
 * detalles finos puntúan alto; el espacio negativo puntúa bajo.
 */
export function regionDetail(canvas: Canvas, x: number, y: number, w: number, h: number): number {
  const x0 = Math.max(1, Math.floor(x));
  const y0 = Math.max(1, Math.floor(y));
  const x1 = Math.min(canvas.width - 2, Math.ceil(x + w));
  const y1 = Math.min(canvas.height - 2, Math.ceil(y + h));
  let sum = 0;
  let n = 0;
  for (let yy = y0; yy < y1; yy += 3) {
    for (let xx = x0; xx < x1; xx += 3) {
      const i = (yy * canvas.width + xx) * 4;
      const right = (yy * canvas.width + xx + 2) * 4;
      const down = ((yy + 2) * canvas.width + xx) * 4;
      const lum = (p: number) =>
        0.2126 * canvas.data[p]! + 0.7152 * canvas.data[p + 1]! + 0.0722 * canvas.data[p + 2]!;
      const c = lum(i);
      sum += (Math.abs(lum(right) - c) + Math.abs(lum(down) - c)) / 2;
      n++;
    }
  }
  return n ? Math.min(1, sum / n / 40) : 0.5;
}
