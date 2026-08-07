/**
 * Historia 1080×1920 ("vista previa enmarcada" del post publicado).
 * Plantilla reutilizable: solo cambian la portada, el badge de categoría y el
 * titular; el degradado, la paleta y la tipografía de marca son fijos.
 */
import jpeg from "jpeg-js";

import { COLOR_HEX } from "./types";
import {
  createCanvas,
  drawImageRounded,
  fillPolygon,
  fillRoundedRect,
  fillVerticalGradient,
  hexToRgb,
} from "./raster.server";
import {
  decodeImage,
  drawLines,
  fitOneLine,
  loadFonts,
  measure,
  wrap,
  toBase64,
  type Typography,
} from "./render.server";

export const STORY_W = 1080;
export const STORY_H = 1920;

const MARGIN = 96;
const PREVIEW_X = 140;
const PREVIEW_W = STORY_W - PREVIEW_X * 2;
const PREVIEW_Y = 292;
const PREVIEW_H = Math.round((PREVIEW_W * 5) / 4);

const HANDLE = "@glamouryestilo.official";

/** Genera la historia vertical y la devuelve en base64 (JPEG). */
export async function renderStoryJpegBase64(input: {
  coverBytes: Uint8Array;
  badge: string;
  headline: string;
}): Promise<string> {
  const fonts = await loadFonts();
  const cover = decodeImage(input.coverBytes);

  const canvas = createCanvas(STORY_W, STORY_H, hexToRgb(COLOR_HEX.ink));
  fillVerticalGradient(canvas, [24, 20, 16], [8, 7, 6]);

  const gold = hexToRgb(COLOR_HEX.gold);
  const cream = hexToRgb(COLOR_HEX.cream);

  const boxX = MARGIN;
  const boxW = STORY_W - MARGIN * 2;

  // 1) Flecha hacia arriba + llamada a la acción.
  const arrowCx = STORY_W / 2;
  const arrowTop = 128;
  fillPolygon(
    canvas,
    [
      [arrowCx, arrowTop],
      [arrowCx + 34, arrowTop + 38],
      [arrowCx + 11, arrowTop + 38],
      [arrowCx + 11, arrowTop + 74],
      [arrowCx - 11, arrowTop + 74],
      [arrowCx - 11, arrowTop + 38],
      [arrowCx - 34, arrowTop + 38],
    ],
    gold,
    0.95,
  );

  const cueTypo: Typography = {
    font: fonts.sansMedium,
    size: 27,
    letterSpacing: 0.22,
    lineHeight: 1.3,
    color: COLOR_HEX.gold,
    caps: true,
  };
  drawLines(
    canvas,
    [fitOneLine("TOCA EL PERFIL PARA VER LA PUBLICACIÓN", cueTypo, boxW)],
    cueTypo,
    boxX,
    arrowTop + 108,
    boxW,
    "center",
  );

  // 2) Vista previa enmarcada de la portada ya corregida.
  fillRoundedRect(canvas, PREVIEW_X - 3, PREVIEW_Y - 3, PREVIEW_W + 6, PREVIEW_H + 6, 43, gold, 0.35);
  drawImageRounded(canvas, cover, PREVIEW_X, PREVIEW_Y, PREVIEW_W, PREVIEW_H, 40, 50, 50);

  // 3) Badge de categoría.
  const badgeTypo: Typography = {
    font: fonts.sansMedium,
    size: 26,
    letterSpacing: 0.28,
    lineHeight: 1.2,
    color: COLOR_HEX.gold,
    caps: true,
  };
  const badge = fitOneLine((input.badge || "GLAMOUR").toLocaleUpperCase("es-MX"), badgeTypo, boxW);
  drawLines(canvas, [badge], badgeTypo, boxX, PREVIEW_Y + PREVIEW_H + 52, boxW, "center");

  // 4) Titular (máximo 3 líneas, tipografía refinada).
  const headTypo: Typography = {
    font: fonts.serif,
    size: 60,
    letterSpacing: 0.005,
    lineHeight: 1.14,
    color: COLOR_HEX.white,
    caps: false,
  };
  const headLines = wrap(input.headline.replace(/\s+/g, " ").trim(), headTypo, boxW, 3);
  if (headLines.length === 3) headLines[2] = fitOneLine(headLines[2]!, headTypo, boxW);
  drawLines(canvas, headLines, headTypo, boxX, PREVIEW_Y + PREVIEW_H + 112, boxW, "center");

  // 5) Marca a la izquierda y dominio a la derecha, mismo renglón.
  const footTypo: Typography = {
    font: fonts.sansMedium,
    size: 24,
    letterSpacing: 0.2,
    lineHeight: 1.2,
    color: COLOR_HEX.cream,
    caps: true,
  };
  const footY = 1690;
  drawLines(canvas, ["GLAMOUR & ESTILO"], footTypo, boxX, footY, boxW, "left");
  drawLines(canvas, ["glamouryestilo.com"], { ...footTypo, caps: false }, boxX, footY, boxW, "right");
  fillRoundedRect(canvas, boxX, footY + 46, boxW, 1, 0, cream, 0.22);

  // 6) Botón pill con el color acento de la marca.
  const pillTypo: Typography = {
    font: fonts.sansMedium,
    size: 27,
    letterSpacing: 0.18,
    lineHeight: 1.2,
    color: COLOR_HEX.ink,
    caps: true,
  };
  const pillLabel = fitOneLine("VER LA PUBLICACIÓN EN EL PERFIL", pillTypo, boxW - 120);
  const pillTextW = measure(pillLabel, pillTypo);
  const pillW = Math.min(boxW, pillTextW + 120);
  const pillH = 100;
  const pillX = (STORY_W - pillW) / 2;
  const pillY = 1748;
  fillRoundedRect(canvas, pillX, pillY, pillW, pillH, pillH / 2, gold, 1);
  drawLines(
    canvas,
    [pillLabel],
    pillTypo,
    pillX,
    pillY + (pillH - pillTypo.size * pillTypo.lineHeight) / 2,
    pillW,
    "center",
  );

  // 7) Cuenta de Instagram al final.
  const handleTypo: Typography = {
    font: fonts.sans,
    size: 26,
    letterSpacing: 0.12,
    lineHeight: 1.2,
    color: COLOR_HEX.cream,
    caps: false,
  };
  drawLines(canvas, [HANDLE], handleTypo, boxX, 1878, boxW, "center");

  const encoded = jpeg.encode(
    { data: canvas.data as unknown as Buffer, width: STORY_W, height: STORY_H },
    88,
  );
  return toBase64(new Uint8Array(encoded.data));
}
