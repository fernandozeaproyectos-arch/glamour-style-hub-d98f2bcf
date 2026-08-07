/**
 * Render 1080×1350 en el servidor, en JavaScript puro (sin navegador ni wasm).
 * Replica la composición de <PostCanvas /> para que el post automático sea
 * visualmente idéntico al que se aprueba en el panel.
 */
import jpeg from "jpeg-js";
import { parse as parseFont, type Font, type Glyph } from "opentype.js";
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
  drawCover,
  drawOverlay,
  fillPath,
  fillRect,
  hexToRgb,
  regionLuminance,
  drawScrim,
  type Canvas,
  type SourceImage,
} from "./raster.server";

const SIZE_PX: Record<LineSize, number> = { xs: 32, sm: 48, md: 76, lg: 116, xl: 158, xxl: 216 };

const BLOCK_WIDTH: Record<string, number> = {
  A_HERO_INFERIOR: 0.84,
  B_HERO_LATERAL: 0.54,
  C_NEGATIVE_SPACE: 0.62,
  D_EDITORIAL_CENTER: 0.76,
  E_MAGAZINE_COVER: 0.82,
  F_MINIMAL: 0.66,
  G_TYPOGRAPHIC: 0.88,
  H_SUBJECT_TEXT: 0.5,
};

const FONT_URLS = {
  serif: "https://cdn.jsdelivr.net/npm/@fontsource/playfair-display@5/files/playfair-display-latin-400-normal.woff",
  serifBold:
    "https://cdn.jsdelivr.net/npm/@fontsource/playfair-display@5/files/playfair-display-latin-700-normal.woff",
  serifItalic:
    "https://cdn.jsdelivr.net/npm/@fontsource/playfair-display@5/files/playfair-display-latin-400-italic.woff",
  sans: "https://cdn.jsdelivr.net/npm/@fontsource/manrope@5/files/manrope-latin-400-normal.woff",
  sansMedium: "https://cdn.jsdelivr.net/npm/@fontsource/manrope@5/files/manrope-latin-500-normal.woff",
} as const;

type FontKey = keyof typeof FONT_URLS;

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

async function loadFonts(): Promise<Record<FontKey, Font>> {
  const keys = Object.keys(FONT_URLS) as FontKey[];
  const loaded = await Promise.all(keys.map((k) => loadFont(k)));
  return Object.fromEntries(keys.map((k, i) => [k, loaded[i]!])) as Record<FontKey, Font>;
}

async function loadPhoto(imageUrl: string): Promise<SourceImage> {
  const res = await fetch(imageUrl, { headers: { "user-agent": "GlamourEstiloBot/1.0" } });
  if (!res.ok) throw new Error(`No se pudo descargar la fotografía (HTTP ${res.status}).`);
  const bytes = new Uint8Array(await res.arrayBuffer());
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

  const decoded = jpeg.decode(bytes, { useTArray: true, formatAsRGBA: true });
  return {
    width: decoded.width,
    height: decoded.height,
    data: new Uint8ClampedArray(decoded.data as unknown as ArrayLike<number>),
  };
}

interface Typography {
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
    lineHeight: line.size === "xxl" || line.size === "xl" ? 0.94 : 1.06,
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

function measure(text: string, t: Typography): number {
  return glyphRun(text, t).width;
}


/** Divide el texto en líneas que caben en el ancho disponible. */
function wrap(text: string, t: Typography, maxWidth: number): string[] {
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
  return lines.length ? lines : [""];
}

interface Block {
  kind: "text" | "rule";
  lines?: string[];
  typo?: Typography;
  marginTop?: number;
  height: number;
}

function textBlock(
  raw: string,
  typo: Typography,
  maxWidth: number,
  marginTop = 0,
): Block {
  const text = typo.caps ? raw.toLocaleUpperCase("es-MX") : raw;
  let scaled = typo;
  // Reduce el cuerpo si una sola palabra no cabe, para no romper la caja editorial.
  const longest = text.split(/\s+/).reduce((a, b) => (measure(b, typo) > measure(a, typo) ? b : a), "");
  const overflow = measure(longest, typo) / maxWidth;
  if (overflow > 1) scaled = { ...typo, size: typo.size / overflow };
  const lines = wrap(text, scaled, maxWidth);
  return {
    kind: "text",
    lines,
    typo: scaled,
    marginTop,
    height: lines.length * scaled.size * scaled.lineHeight,
  };
}

function drawTextBlock(canvas: Canvas, block: Block, x: number, y: number, boxWidth: number, align: string) {
  const typo = block.typo!;
  const rgb = hexToRgb(typo.color);
  const ascender = (typo.font.ascender / typo.font.unitsPerEm) * typo.size;
  let cursor = y;
  for (const line of block.lines!) {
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
}


/** Genera el JPEG 1080×1350 del post y lo devuelve en base64. */
export async function renderPostJpegBase64(
  imageUrl: string,
  design: DesignSpec,
): Promise<string> {
  const [photo, fonts] = await Promise.all([loadPhoto(imageUrl), loadFonts()]);

  const canvas = createCanvas(POST_W, POST_H, hexToRgb(COLOR_HEX.ink));
  drawCover(canvas, photo, design.crop?.focusX ?? 50, design.crop?.focusY ?? 40, design.crop?.zoom ?? 1);
  drawOverlay(canvas, design.overlay ?? "none");

  const fallbackInk: InkColor = design.accent === "ink" ? "ink" : "cream";
  const isCenterLayout =
    design.layout === "D_EDITORIAL_CENTER" || design.layout === "E_MAGAZINE_COVER";
  const padX = design.layout === "F_MINIMAL" ? 88 : 76;
  const padY = design.layout === "F_MINIMAL" ? 96 : 150;
  const boxWidth = Math.min(
    (BLOCK_WIDTH[design.layout] ?? 0.8) * POST_W,
    0.88 * POST_W,
  );
  const align = design.align ?? "left";

  const blocks: Block[] = [];
  if (design.kicker?.trim()) {
    blocks.push(
      textBlock(
        design.kicker.trim(),
        {
          font: fonts.serifItalic,
          size: 42,
          letterSpacing: 0,
          lineHeight: 1.15,
          color: resolveColor(design.kickerColor, COLOR_HEX[fallbackInk]),
          caps: false,
        },
        boxWidth,
      ),
    );
  }
  if (isCenterLayout) blocks.push({ kind: "rule", height: 1, marginTop: 10 });
  for (const line of design.lines ?? []) {
    if (!line.text?.trim()) continue;
    blocks.push(textBlock(line.text.trim(), lineTypography(line, fonts, fallbackInk), boxWidth));
  }
  if (design.subhead?.trim()) {
    blocks.push(
      textBlock(
        design.subhead.trim(),
        {
          font: fonts.sans,
          size: 26,
          letterSpacing: 0.16,
          lineHeight: 1.3,
          color: resolveColor(design.subheadColor ?? design.accent, COLOR_HEX.gold),
          caps: true,
        },
        boxWidth,
        34,
      ),
    );
  }

  const gap = 10;
  const totalHeight = blocks.reduce(
    (sum, b, i) => sum + b.height + (b.marginTop ?? 0) + (i ? gap : 0),
    0,
  );

  const [vZone, hZone] = (design.textZone ?? "bottom-left").split("-");
  const boxX =
    hZone === "left"
      ? padX
      : hZone === "right"
        ? POST_W - padX - boxWidth
        : (POST_W - boxWidth) / 2;
  const boxY =
    vZone === "top"
      ? padY
      : vZone === "bottom"
        ? POST_H - padY - totalHeight
        : (POST_H - totalHeight) / 2;

  // Legibilidad: si el texto y la fotografía tienen luminancias parecidas,
  // se añade un velo suave (sin tocar la foto fuera del área tipográfica).
  const primary = blocks.find((b) => b.kind === "text")?.typo?.color ?? COLOR_HEX.cream;
  const [pr, pg, pb] = hexToRgb(primary);
  const textLum = (0.2126 * pr + 0.7152 * pg + 0.0722 * pb) / 255;
  const bgLum = regionLuminance(canvas, boxX, boxY, boxWidth, totalHeight);
  if (Math.abs(textLum - bgLum) < 0.42) {
    const scrim: [number, number, number] = textLum > 0.5 ? [10, 9, 8] : [246, 239, 227];
    drawScrim(canvas, boxX, boxY, boxWidth, totalHeight, scrim, 0.52);
  }

  let cursorY = boxY;

  blocks.forEach((block, i) => {
    cursorY += (i ? gap : 0) + (block.marginTop ?? 0);
    if (block.kind === "rule") {
      const ruleW = 96;
      const rx =
        align === "center"
          ? boxX + (boxWidth - ruleW) / 2
          : align === "right"
            ? boxX + boxWidth - ruleW
            : boxX;
      fillRect(canvas, rx, cursorY, ruleW, 1, hexToRgb(resolveColor(design.accent, COLOR_HEX.gold)), 0.8);
    } else {
      drawTextBlock(canvas, block, boxX, cursorY, boxWidth, align);
    }
    cursorY += block.height;
  });

  const encoded = jpeg.encode(
    { data: canvas.data as unknown as Buffer, width: POST_W, height: POST_H },
    88,
  );
  return toBase64(new Uint8Array(encoded.data));
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}
