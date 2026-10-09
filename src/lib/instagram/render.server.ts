/**
 * Render 1080×1350 en el servidor, en JavaScript puro (sin navegador ni wasm).
 *
 * Reglas de portada (tapa de revista):
 * - La fotografía es la protagonista y ocupa el 100% del fondo.
 * - Zonas de seguridad: ningún texto entra en el 9% exterior del lienzo.
 * - Todo el texto vive en UNA sola zona continua y nunca cruza la línea
 *   divisoria de un collage.
 * - Máximo dos niveles: titular corto + un subtítulo de una sola línea.
 * - El bloque tipográfico nunca supera el 25% del área del lienzo.
 * - Validación final: si el texto no cabe limpio, se acorta automáticamente.
 */
import jpeg from "jpeg-js";
import type { Font, Glyph } from "opentype.js";
import { parse as parseFont } from "opentype.js/dist/opentype.mjs";
import { decode as decodePng } from "fast-png";

import {
  COLOR_HEX,
  POST_H,
  POST_W,
  resolveColor,
  type DesignSpec,
  type InkColor,
  type LineSize,
  type TextLine,
} from "./types";
import {
  createCanvas,
  detectSeam,
  drawCover,
  drawOverlay,
  fillPath,
  hexToRgb,
  regionLuminance,
  regionDetail,
  drawScrim,
  type Canvas,
  type SourceImage,
} from "./raster.server";
import { computeSubjectCrop, facesAreSafe } from "./subject-crop";

const SIZE_PX: Record<LineSize, number> = { xs: 32, sm: 48, md: 76, lg: 116, xl: 158, xxl: 216 };

/** Margen de seguridad: 9% del ancho/alto. Nunca entra texto ahí. */
const SAFE_X = Math.round(POST_W * 0.09);
const SAFE_Y = Math.round(POST_H * 0.09);
/** El bloque de texto no puede pasar del 25% del área del lienzo. */
const MAX_TEXT_AREA = 0.25;
/** Separación mínima entre el texto y la costura de un collage. */
const SEAM_GAP = 40;

const FONT_URLS = {
  serif: "https://cdn.jsdelivr.net/npm/@fontsource/playfair-display@5/files/playfair-display-latin-400-normal.woff",
  serifBold:
    "https://cdn.jsdelivr.net/npm/@fontsource/playfair-display@5/files/playfair-display-latin-700-normal.woff",
  serifItalic:
    "https://cdn.jsdelivr.net/npm/@fontsource/playfair-display@5/files/playfair-display-latin-400-italic.woff",
  sans: "https://cdn.jsdelivr.net/npm/@fontsource/manrope@5/files/manrope-latin-400-normal.woff",
  sansMedium: "https://cdn.jsdelivr.net/npm/@fontsource/manrope@5/files/manrope-latin-500-normal.woff",
} as const;

export type FontKey = keyof typeof FONT_URLS;

const fontCache = new Map<FontKey, Font>();

async function loadFont(key: FontKey): Promise<Font> {
  const cached = fontCache.get(key);
  if (cached) return cached;
  const res = await fetch(FONT_URLS[key]);
  if (!res.ok) throw new Error(`No se pudo cargar la tipografía ${key} (HTTP ${res.status}).`);
  const font = parseFont(await res.arrayBuffer());
  fontCache.set(key, font);
  return font;
}

export async function loadFonts(): Promise<Record<FontKey, Font>> {
  const keys = Object.keys(FONT_URLS) as FontKey[];
  const loaded = await Promise.all(keys.map((k) => loadFont(k)));
  return Object.fromEntries(keys.map((k, i) => [k, loaded[i]!])) as Record<FontKey, Font>;
}

export function decodeImage(bytes: Uint8Array): SourceImage {
  const isPng = bytes[0] === 0x89 && bytes[1] === 0x50;
  if (isPng) {
    const png = decodePng(bytes);
    const channels = png.channels;
    const src = png.data as unknown as ArrayLike<number>;
    const shift = png.depth === 16 ? 8 : 0;
    const out = new Uint8ClampedArray(png.width * png.height * 4);
    for (let i = 0; i < png.width * png.height; i++) {
      const s = i * channels;
      const r = Number(src[s]) >> shift;
      const g = channels >= 3 ? Number(src[s + 1]) >> shift : r;
      const b = channels >= 3 ? Number(src[s + 2]) >> shift : r;
      out[i * 4] = r;
      out[i * 4 + 1] = g;
      out[i * 4 + 2] = b;
      out[i * 4 + 3] = 255;
    }
    return { width: png.width, height: png.height, data: out };
  }
  const decoded = jpeg.decode(bytes, {
    useTArray: true,
    formatAsRGBA: true,
    maxMemoryUsageInMB: 320,
    maxResolutionInMP: 120,
  });
  return {
    width: decoded.width,
    height: decoded.height,
    data: new Uint8ClampedArray(decoded.data as unknown as ArrayLike<number>),
  };
}

async function fetchBytes(url: string): Promise<Uint8Array> {
  const res = await fetch(url, {
    headers: { "user-agent": "GlamourEstiloBot/1.0", accept: "image/*" },
    signal: AbortSignal.timeout(20000),
    redirect: "follow",
  });
  if (!res.ok) throw new Error(`No se pudo descargar la fotografía (HTTP ${res.status}).`);
  return new Uint8Array(await res.arrayBuffer());
}

/**
 * Variantes reducidas de la misma fotografía. Las portadas subidas a mano
 * llegan en JPEG de 100 MP (11430 × 8572): decodificarlas en RGBA supera la
 * memoria del runtime y la generación del post fallaba con
 * "maxMemoryUsageInMB limit exceeded" (que el panel mostraba como
 * "Internal server error"). Se pide una versión de 1800 px.
 */
function downscaledUrls(target: string): string[] {
  const out: string[] = [];
  try {
    const u = new URL(target);
    // Transformación nativa del almacenamiento del backend.
    if (u.pathname.includes("/storage/v1/object/")) {
      const t = new URL(target);
      t.pathname = t.pathname.replace("/storage/v1/object/", "/storage/v1/render/image/");
      t.searchParams.set("width", "1800");
      t.searchParams.set("resize", "contain");
      t.searchParams.set("quality", "88");
      out.push(t.toString());
    }
  } catch {
    /* URL inválida: sin variantes */
  }
  const q = new URLSearchParams({ url: target, w: "1800", output: "jpg", q: "88", n: "-1" });
  out.push(`https://images.weserv.nl/?${q.toString()}`);
  return out;
}

export async function loadPhoto(imageUrl: string): Promise<SourceImage> {
  let firstError: unknown = null;
  const tryUrl = async (url: string) => decodeImage(await fetchBytes(url));

  try {
    return await tryUrl(imageUrl);
  } catch (e) {
    firstError = e;
  }
  for (const alt of downscaledUrls(imageUrl)) {
    try {
      return await tryUrl(alt);
    } catch {
      /* siguiente variante */
    }
  }
  throw firstError instanceof Error
    ? firstError
    : new Error("No se pudo procesar la fotografía.");
}

export interface Typography {
  font: Font;
  size: number;
  letterSpacing: number; // em
  lineHeight: number;
  color: string;
  caps: boolean;
}

function lineTypography(
  line: TextLine,
  fonts: Record<FontKey, Font>,
  fallback: InkColor,
): Typography {
  const isSans = line.style === "sans" || line.style === "sans-caps";
  const caps = line.style === "caps" || line.style === "sans-caps";
  const font = isSans
    ? caps
      ? fonts.sansMedium
      : fonts.sans
    : line.style === "italic"
      ? fonts.serifItalic
      : caps
        ? fonts.serifBold
        : fonts.serif;
  const base = SIZE_PX[line.size];
  return {
    font,
    size: isSans ? base * 0.72 : base,
    letterSpacing: isSans ? (caps ? 0.22 : 0.08) : caps ? 0.05 : line.size === "xxl" ? -0.005 : 0.005,
    lineHeight: line.size === "xxl" || line.size === "xl" ? 0.98 : 1.08,
    color: resolveColor(line.color, COLOR_HEX[fallback]),
    caps,
  };
}

/**
 * Recorre el texto glifo a glifo. Se evita `font.getPath`/`getAdvanceWidth`
 * porque el motor de shaping de opentype.js falla con algunas tablas GSUB.
 */
function glyphRun(text: string, t: Typography): { glyphs: Glyph[]; advances: number[]; width: number } {
  const scale = t.size / t.font.unitsPerEm;
  const spacing = t.letterSpacing * t.size;
  const glyphs = [...text].map((ch) => t.font.charToGlyph(ch));
  const advances: number[] = [];
  let width = 0;
  glyphs.forEach((glyph, i) => {
    let advance = (glyph.advanceWidth ?? 0) * scale + spacing;
    const next = glyphs[i + 1];
    if (next) advance += t.font.getKerningValue(glyph, next) * scale;
    advances.push(advance);
    width += advance;
  });
  return { glyphs, advances, width: Math.max(0, width - spacing) };
}

export function measure(text: string, t: Typography): number {
  return glyphRun(text, t).width;
}

/** Divide el texto en líneas que caben en el ancho disponible. */
export function wrap(text: string, t: Typography, maxWidth: number, maxLines = 99): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (measure(next, t) <= maxWidth || !current) current = next;
    else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return (lines.length ? lines : [""]).slice(0, maxLines);
}

/** Recorta el texto a una sola línea que quepa en `maxWidth`. */
export function fitOneLine(text: string, t: Typography, maxWidth: number): string {
  if (measure(text, t) <= maxWidth) return text;
  const words = text.split(/\s+/).filter(Boolean);
  let out = "";
  for (const word of words) {
    const next = out ? `${out} ${word}` : word;
    if (measure(next, t) > maxWidth) break;
    out = next;
  }
  if (out) return out;
  let chars = [...text];
  while (chars.length > 1 && measure(`${chars.join("")}…`, t) > maxWidth) chars = chars.slice(0, -1);
  return `${chars.join("")}…`;
}

/** Dibuja un párrafo ya dividido en líneas. Devuelve la altura consumida. */
export function drawLines(
  canvas: Canvas,
  lines: string[],
  typo: Typography,
  x: number,
  y: number,
  boxWidth: number,
  align: "left" | "center" | "right",
): number {
  const rgb = hexToRgb(typo.color);
  const ascender = (typo.font.ascender / typo.font.unitsPerEm) * typo.size;
  let cursor = y;
  for (const line of lines) {
    const run = glyphRun(line, typo);
    const lx =
      align === "center"
        ? x + (boxWidth - run.width) / 2
        : align === "right"
          ? x + boxWidth - run.width
          : x;
    let pen = lx;
    run.glyphs.forEach((glyph, i) => {
      const path = glyph.getPath(pen, cursor + ascender, typo.size);
      fillPath(canvas, path, rgb, 1);
      pen += run.advances[i]!;
    });
    cursor += typo.size * typo.lineHeight;
  }
  return cursor - y;
}

interface Para {
  lines: string[];
  typo: Typography;
  marginTop: number;
  height: number;
}

function paragraph(
  raw: string,
  typo: Typography,
  maxWidth: number,
  maxLines: number,
  marginTop = 0,
): Para {
  const text = typo.caps ? raw.toLocaleUpperCase("es-MX") : raw;
  let scaled = typo;
  // Si una sola palabra no cabe, se reduce el cuerpo antes que desbordar.
  const longest = text.split(/\s+/).reduce((a, b) => (measure(b, typo) > measure(a, typo) ? b : a), "");
  const overflow = measure(longest, typo) / maxWidth;
  if (overflow > 1) scaled = { ...typo, size: typo.size / overflow };
  let lines = wrap(text, scaled, maxWidth);
  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    const last = lines[maxLines - 1]!;
    lines[maxLines - 1] = fitOneLine(`${last}…`, scaled, maxWidth);
  }
  return {
    lines,
    typo: scaled,
    marginTop,
    height: lines.length * scaled.size * scaled.lineHeight,
  };
}

interface Area {
  left: number;
  right: number;
  top: number;
  bottom: number;
  v: "top" | "center" | "bottom";
  h: "left" | "center" | "right";
}

/**
 * Elige UNA zona continua para todo el texto: dentro de los márgenes de
 * seguridad, sin cruzar la costura de un collage y sobre el área con menos
 * densidad visual (evita rostros, manos y detalles finos).
 */
function chooseArea(
  canvas: Canvas,
  design: DesignSpec,
  seam: ReturnType<typeof detectSeam>,
): Area {
  let left = SAFE_X;
  let right = POST_W - SAFE_X;
  let top = SAFE_Y;
  let bottom = POST_H - SAFE_Y;

  if (seam?.axis === "vertical") {
    // El texto vive completo en el lado más amplio; nunca cruza la costura.
    const leftRoom = seam.position - SEAM_GAP - SAFE_X;
    const rightRoom = POST_W - SAFE_X - (seam.position + SEAM_GAP);
    if (leftRoom >= rightRoom) right = seam.position - SEAM_GAP;
    else left = seam.position + SEAM_GAP;
  } else if (seam?.axis === "horizontal") {
    const topRoom = seam.position - SEAM_GAP - SAFE_Y;
    const bottomRoom = POST_H - SAFE_Y - (seam.position + SEAM_GAP);
    if (bottomRoom >= topRoom) top = seam.position + SEAM_GAP;
    else bottom = seam.position - SEAM_GAP;
  }

  const maxH = Math.min(bottom - top, POST_H * MAX_TEXT_AREA);

  const [, hRaw] = (design.textZone ?? "bottom-left").split("-");
  // Regla fija: el bloque de texto vive siempre en la franja inferior.
  const wanted = `bottom-${hRaw ?? "left"}`;

  const candidates: Area[] = ([
    { left, right, top: bottom - maxH, bottom, v: "bottom", h: "left" },
    { left, right, top: bottom - maxH, bottom, v: "bottom", h: "center" },
    { left, right, top: bottom - maxH, bottom, v: "bottom", h: "right" },
  ] as Area[]).filter((c) => c.right - c.left > 260 && c.bottom - c.top > 120);

  const scored = candidates.map((c) => ({
    area: c,
    detail: regionDetail(canvas, c.left, c.top, c.right - c.left, c.bottom - c.top),
  }));
  const best = scored.reduce((a, b) => (b.detail < a.detail ? b : a));
  // Se respeta la zona del director de arte salvo que esté claramente ocupada.
  const preferred = scored.find((s) => `${s.area.v}-${s.area.h}` === wanted);
  return preferred && preferred.detail <= best.detail * 1.18 ? preferred.area : best.area;
}


/** Genera el JPEG 1080×1350 del post y lo devuelve en base64. */
export async function renderPostJpegBase64(
  imageUrl: string,
  design: DesignSpec,
): Promise<string> {
  const [photo, fonts] = await Promise.all([loadPhoto(imageUrl), loadFonts()]);

  const canvas = createCanvas(POST_W, POST_H, hexToRgb(COLOR_HEX.ink));
  // Recorte con detección de sujeto: si el post trae el sujeto detectado, el
  // encuadre se recalcula para centrar rostro y torso, dejar aire alrededor y
  // garantizar que ningún rostro quede cortado por el borde del lienzo.
  let crop = {
    focusX: design.crop?.focusX ?? 50,
    focusY: design.crop?.focusY ?? 40,
    zoom: design.crop?.zoom ?? 1,
  };
  const subject = design.crop?.subject;
  if (subject?.box) {
    const faces = subject.faces ?? [];
    crop = computeSubjectCrop({
      imgW: photo.width,
      imgH: photo.height,
      canvasW: POST_W,
      canvasH: POST_H,
      subject: { box: subject.box, faces },
    });
    if (
      !facesAreSafe({
        imgW: photo.width,
        imgH: photo.height,
        canvasW: POST_W,
        canvasH: POST_H,
        crop,
        faces,
      })
    ) {
      crop = computeSubjectCrop({
        imgW: photo.width,
        imgH: photo.height,
        canvasW: POST_W,
        canvasH: POST_H,
        subject: { box: subject.box, faces },
        maxZoom: 1,
      });
    }
  }
  drawCover(canvas, photo, crop.focusX, crop.focusY, crop.zoom);
  drawOverlay(canvas, design.overlay ?? "none");

  const seam = detectSeam(canvas);
  const area = chooseArea(canvas, design, seam);
  const areaW = area.right - area.left;
  const areaH = area.bottom - area.top;
  const align = (design.align ?? "left") as "left" | "center" | "right";
  const fallbackInk: InkColor = design.accent === "ink" ? "ink" : "cream";

  // Ancho del bloque: nunca más allá de la zona segura ni de la costura.
  const boxWidth = Math.min(areaW, POST_W * (area.h === "center" ? 0.8 : 0.78));
  // Altura disponible: zona continua limitada al 25% del área del lienzo.
  const maxHeight = Math.min(areaH, POST_H * MAX_TEXT_AREA);

  // ── Dos niveles como máximo: titular + un subtítulo de una línea. ──────────
  const titleLines = (design.lines ?? []).filter((l) => l.text?.trim());
  const supportRaw = (design.subhead?.trim() || design.kicker?.trim() || "").replace(/\s+/g, " ");

  const buildParas = (scale: number): Para[] => {
    const paras: Para[] = [];
    for (const line of titleLines.slice(0, 3)) {
      const typo = lineTypography(line, fonts, fallbackInk);
      paras.push(paragraph(line.text.trim(), { ...typo, size: typo.size * scale }, boxWidth, 2));
    }
    if (supportRaw) {
      const typo: Typography = {
        font: fonts.sans,
        size: 26 * scale,
        letterSpacing: 0.16,
        lineHeight: 1.3,
        color: resolveColor(design.subheadColor ?? design.accent, COLOR_HEX.gold),
        caps: true,
      };
      const text = fitOneLine(supportRaw.toLocaleUpperCase("es-MX"), typo, boxWidth);
      paras.push({
        lines: [text],
        typo,
        marginTop: 30 * scale,
        height: typo.size * typo.lineHeight,
      });
    }
    return paras;
  };

  const gap = 10;
  const totalOf = (paras: Para[]) =>
    paras.reduce((sum, p, i) => sum + p.height + p.marginTop + (i ? gap : 0), 0);

  let paras = buildParas(1);
  let scale = 1;
  // 1) Reducir escala tipográfica hasta caber en la zona segura.
  while (totalOf(paras) > maxHeight && scale > 0.62) {
    scale -= 0.05;
    paras = buildParas(scale);
  }
  // 2) Si aún no cabe, se acorta el titular quitando la línea menos jerárquica.
  while (totalOf(paras) > maxHeight && titleLines.length > 1) {
    let smallest = 0;
    titleLines.forEach((l, i) => {
      if (SIZE_PX[l.size] < SIZE_PX[titleLines[smallest]!.size]) smallest = i;
    });
    titleLines.splice(smallest, 1);
    paras = buildParas(scale);
  }

  const totalHeight = Math.min(totalOf(paras), maxHeight);

  // ── Posición del bloque dentro de la zona segura elegida ───────────────────
  let boxX =
    area.h === "left"
      ? area.left
      : area.h === "right"
        ? area.right - boxWidth
        : area.left + (areaW - boxWidth) / 2;
  let boxY =
    area.v === "top"
      ? area.top
      : area.v === "bottom"
        ? area.bottom - totalHeight
        : area.top + (areaH - totalHeight) / 2;

  // Validación estricta: ningún carácter fuera del área segura.
  boxX = Math.min(Math.max(boxX, area.left), Math.max(area.left, area.right - boxWidth));
  boxY = Math.min(Math.max(boxY, area.top), Math.max(area.top, area.bottom - totalHeight));

  // Legibilidad: degradado sutil solo detrás del texto, nunca un bloque opaco.
  const bgLum = regionLuminance(canvas, boxX, boxY, boxWidth, totalHeight);
  const lumOf = (hex: string) => {
    const [r, g, b] = hexToRgb(hex);
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  };
  // Se toma el nivel con menos contraste (a veces es el subtítulo dorado).
  const worst = paras
    .map((p) => lumOf(p.typo.color))
    .reduce(
      (a, l) => (Math.abs(l - bgLum) < Math.abs(a - bgLum) ? l : a),
      lumOf(paras[0]?.typo.color ?? COLOR_HEX.cream),
    );
  const textLum = worst;
  if (Math.abs(textLum - bgLum) < 0.42) {
    const scrim: [number, number, number] = textLum > 0.5 ? [10, 9, 8] : [246, 239, 227];
    drawScrim(canvas, boxX, boxY, boxWidth, totalHeight, scrim, 0.5, 150);
  }

  let cursorY = boxY;
  paras.forEach((para, i) => {
    cursorY += (i ? gap : 0) + para.marginTop;
    drawLines(canvas, para.lines, para.typo, boxX, cursorY, boxWidth, align);
    cursorY += para.height;
  });

  const encoded = jpeg.encode(
    { data: canvas.data as unknown as Buffer, width: POST_W, height: POST_H },
    88,
  );
  return toBase64(new Uint8Array(encoded.data));
}

export function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}
