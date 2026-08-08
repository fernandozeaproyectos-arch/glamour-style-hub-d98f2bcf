/**
 * Recorte con detección de sujeto (subject-aware crop).
 *
 * Matemática pura y compartida entre el render de servidor y la vista previa
 * del panel. Recibe las cajas normalizadas (0-1) del sujeto principal y de los
 * rostros detectados por el análisis visual y devuelve focusX/focusY/zoom para
 * que:
 *   - el sujeto quepa COMPLETO en el lienzo, con aire alrededor,
 *   - ningún rostro toque el borde del encuadre,
 *   - la persona sea el elemento más grande del encuadre.
 */

export interface Box {
  /** 0-1, relativo al ancho/alto de la fotografía original. */
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SubjectInfo {
  /** Caja que envuelve al sujeto (o sujetos) principal. */
  box: Box;
  /** Cajas de los rostros detectados. */
  faces?: Box[];
}

export interface CropSpec {
  focusX: number;
  focusY: number;
  zoom: number;
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

function union(boxes: Box[]): Box | null {
  if (!boxes.length) return null;
  const x0 = Math.min(...boxes.map((b) => b.x));
  const y0 = Math.min(...boxes.map((b) => b.y));
  const x1 = Math.max(...boxes.map((b) => b.x + b.w));
  const y1 = Math.max(...boxes.map((b) => b.y + b.h));
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** Añade aire alrededor del sujeto: más generoso arriba (cabeza). */
function withPadding(box: Box): Box {
  const padX = Math.max(0.05, box.w * 0.16);
  const padTop = Math.max(0.06, box.h * 0.18);
  const padBottom = Math.max(0.04, box.h * 0.1);
  const x = clamp(box.x - padX, 0, 1);
  const y = clamp(box.y - padTop, 0, 1);
  const w = clamp(box.x + box.w + padX, 0, 1) - x;
  const h = clamp(box.y + box.h + padBottom, 0, 1) - y;
  return { x, y, w, h };
}

/**
 * Calcula el recorte para un lienzo `cover` (mismo modelo que `drawCover`:
 * escala = max(cw/iw, ch/ih) * zoom y desplazamiento por focus 0-100).
 */
export function computeSubjectCrop(opts: {
  imgW: number;
  imgH: number;
  canvasW: number;
  canvasH: number;
  subject: SubjectInfo;
  /** Zoom máximo permitido (por defecto 1.25). */
  maxZoom?: number;
}): CropSpec {
  const { imgW, imgH, canvasW, canvasH } = opts;
  const maxZoom = opts.maxZoom ?? 1.25;
  const faces = (opts.subject.faces ?? []).filter((f) => f.w > 0 && f.h > 0);
  const core = union([opts.subject.box, ...faces].filter(Boolean) as Box[]) ?? opts.subject.box;
  const target = withPadding(core);

  const baseScale = Math.max(canvasW / imgW, canvasH / imgH);

  // Zoom máximo que mantiene el sujeto (con aire) completo dentro del lienzo.
  const fitZoom = Math.min(
    canvasW / (target.w * imgW * baseScale),
    canvasH / (target.h * imgH * baseScale),
  );
  // Zoom deseado para que el sujeto sea protagónico (~78% de la altura útil).
  const wantZoom = 0.78 / Math.max(0.2, target.h);
  const zoom = clamp(Math.min(fitZoom, wantZoom), 1, maxZoom);

  const scale = baseScale * zoom;
  const drawW = imgW * scale;
  const drawH = imgH * scale;

  const axis = (
    span: number,
    draw: number,
    start: number,
    size: number,
  ): number => {
    const slack = span - draw; // <= 0
    if (slack >= 0) return 50;
    const centerOffset = span / 2 - (start + size / 2) * draw;
    // Mantener el sujeto completo dentro del lienzo.
    const minOffset = span - (start + size) * draw; // borde final visible
    const maxOffset = -start * draw; // borde inicial visible
    const offset = clamp(centerOffset, Math.min(minOffset, maxOffset), Math.max(minOffset, maxOffset));
    return clamp((clamp(offset, slack, 0) / slack) * 100, 0, 100);
  };

  return {
    focusX: Math.round(axis(canvasW, drawW, target.x, target.w)),
    focusY: Math.round(axis(canvasH, drawH, target.y, target.h)),
    zoom: Number(zoom.toFixed(3)),
  };
}

/**
 * Verifica que ningún rostro quede cortado por el borde del lienzo.
 * Devuelve `true` si el encuadre es seguro.
 */
export function facesAreSafe(opts: {
  imgW: number;
  imgH: number;
  canvasW: number;
  canvasH: number;
  crop: CropSpec;
  faces: Box[];
}): boolean {
  const { imgW, imgH, canvasW, canvasH, crop } = opts;
  if (!opts.faces.length) return true;
  const scale = Math.max(canvasW / imgW, canvasH / imgH) * Math.max(1, crop.zoom);
  const drawW = imgW * scale;
  const drawH = imgH * scale;
  const offsetX = (canvasW - drawW) * (crop.focusX / 100);
  const offsetY = (canvasH - drawH) * (crop.focusY / 100);
  const margin = 8;
  return opts.faces.every((f) => {
    const x0 = offsetX + f.x * drawW;
    const x1 = offsetX + (f.x + f.w) * drawW;
    const y0 = offsetY + f.y * drawH;
    const y1 = offsetY + (f.y + f.h) * drawH;
    return x0 >= -margin && y0 >= -margin && x1 <= canvasW + margin && y1 <= canvasH + margin;
  });
}
