import jpeg from "jpeg-js";
import type { Font } from "opentype.js";
import { parse as parseFont } from "opentype.js/dist/opentype.mjs";
import fontAsset from "./assets/playfair-display.json";
import { createCanvas, fillRect } from "../instagram/raster.server";
import { drawLines, measure, wrap, fitOneLine, type Typography } from "../instagram/render.server";
import { editorialCoverSchema, type EditorialCover } from "./cover-data";

let cachedFont: Font | undefined;
function font(): Font {
  if (!cachedFont) {
    const bytes = Uint8Array.from(atob(fontAsset.base64), (char) => char.charCodeAt(0));
    cachedFont = parseFont(bytes.buffer);
  }
  return cachedFont;
}

/** Original informational artwork; no downloads, photographs or AI requests. */
export function renderEditorialCover(input: EditorialCover): Uint8Array {
  const data = editorialCoverSchema.parse(input);
  const canvas = createCanvas(1200, 630, [16, 16, 16]);
  const gold: [number, number, number] = [205, 172, 104];
  fillRect(canvas, 55, 55, 1090, 2, gold);
  fillRect(canvas, 55, 572, 1090, 2, gold);
  const type = (size: number, color = "#f4efe5"): Typography => ({
    font: font(),
    size,
    letterSpacing: 0,
    lineHeight: 1.2,
    color,
    caps: false,
  });
  drawLines(canvas, ["GLAMOUR & ESTILO"], type(24, "#cdac68"), 65, 78, 1070, "left");
  drawLines(canvas, ["AGENDA · EVENTO ANUNCIADO"], type(18, "#cdac68"), 65, 129, 1070, "left");
  let titleType = type(64);
  while (
    titleType.size > 28 &&
    (wrap(data.title, titleType, 1070).length > 3 ||
      measure(data.title.split(/\s+/).sort((a, b) => b.length - a.length)[0], titleType) > 1070)
  )
    titleType = type(titleType.size - 2);
  drawLines(
    canvas,
    wrap(data.title, titleType, 1070, 3).map((line) => fitOneLine(line, titleType, 1070)),
    titleType,
    65,
    181,
    1070,
    "left",
  );
  drawLines(
    canvas,
    [fitOneLine(`${data.venue} · ${data.city}`, type(26), 1070)],
    type(26),
    65,
    445,
    1070,
    "left",
  );
  const [year, month, day] = data.date.slice(0, 10).split("-");
  drawLines(canvas, [`${day}/${month}/${year}`], type(30, "#cdac68"), 65, 495, 1070, "left");
  drawLines(
    canvas,
    ["Ilustración editorial · Consulta los detalles en la fuente oficial"],
    type(16, "#cdac68"),
    65,
    590,
    1070,
    "left",
  );
  return new Uint8Array(
    jpeg.encode({ data: canvas.data as unknown as Buffer, width: 1200, height: 630 }, 85).data,
  );
}

export function editorialCoverResponse(request: Request): Response {
  const params = new URL(request.url).searchParams;
  const raw = params.get("data");
  if (params.get("v") !== "1" || !raw || raw.length > 1200)
    return new Response("Invalid cover", { status: 400 });
  let data: EditorialCover;
  try {
    data = editorialCoverSchema.parse(JSON.parse(raw));
  } catch {
    return new Response("Invalid cover", { status: 400 });
  }
  const bytes = renderEditorialCover(data);
  return new Response(bytes as unknown as BodyInit, {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "public, max-age=86400, s-maxage=86400",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
