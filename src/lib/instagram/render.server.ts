/**
 * Render 1080 × 1350 en el servidor (sin navegador).
 * satori compone el SVG editorial, resvg lo rasteriza y jpeg-js lo codifica.
 * Permite que el cron publique en Instagram de forma totalmente automática.
 */
import satori from "satori";
import { initWasm, Resvg } from "@resvg/resvg-wasm";
import jpeg from "jpeg-js";
import {
  COLOR_HEX,
  resolveColor,
  POST_H,
  POST_W,
  type DesignSpec,
  type InkColor,
  type LineSize,
} from "./types";

const SIZE_PX: Record<LineSize, number> = { xs: 32, sm: 48, md: 76, lg: 116, xl: 158, xxl: 216 };

const TEXT_BLOCK_WIDTH: Record<string, string> = {
  A_HERO_INFERIOR: "84%",
  B_HERO_LATERAL: "54%",
  C_NEGATIVE_SPACE: "62%",
  D_EDITORIAL_CENTER: "76%",
  E_MAGAZINE_COVER: "82%",
  F_MINIMAL: "66%",
  G_TYPOGRAPHIC: "88%",
  H_SUBJECT_TEXT: "50%",
};

const FONT_FILES = {
  serif: "https://cdn.jsdelivr.net/npm/@fontsource/playfair-display@5/files/playfair-display-latin-400-normal.woff",
  serifBold:
    "https://cdn.jsdelivr.net/npm/@fontsource/playfair-display@5/files/playfair-display-latin-700-normal.woff",
  serifItalic:
    "https://cdn.jsdelivr.net/npm/@fontsource/playfair-display@5/files/playfair-display-latin-400-italic.woff",
  sans: "https://cdn.jsdelivr.net/npm/@fontsource/manrope@5/files/manrope-latin-400-normal.woff",
  sansMedium: "https://cdn.jsdelivr.net/npm/@fontsource/manrope@5/files/manrope-latin-500-normal.woff",
} as const;

type SatoriFont = { name: string; data: ArrayBuffer; weight: 400 | 500 | 700; style: "normal" | "italic" };

let fontsPromise: Promise<SatoriFont[]> | null = null;

async function loadFont(url: string): Promise<ArrayBuffer> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`No se pudo descargar la tipografía (HTTP ${res.status}).`);
  return res.arrayBuffer();
}

function fonts(): Promise<SatoriFont[]> {
  if (!fontsPromise) {
    fontsPromise = (async () => {
      const [serif, serifBold, serifItalic, sans, sansMedium] = await Promise.all([
        loadFont(FONT_FILES.serif),
        loadFont(FONT_FILES.serifBold),
        loadFont(FONT_FILES.serifItalic),
        loadFont(FONT_FILES.sans),
        loadFont(FONT_FILES.sansMedium),
      ]);
      return [
        { name: "Playfair Display", data: serif, weight: 400, style: "normal" },
        { name: "Playfair Display", data: serifBold, weight: 700, style: "normal" },
        { name: "Playfair Display", data: serifItalic, weight: 400, style: "italic" },
        { name: "Manrope", data: sans, weight: 400, style: "normal" },
        { name: "Manrope", data: sansMedium, weight: 500, style: "normal" },
      ] satisfies SatoriFont[];
    })().catch((e) => {
      fontsPromise = null;
      throw e;
    });
  }
  return fontsPromise;
}

let wasmReady: Promise<void> | null = null;

function ensureWasm(): Promise<void> {
  if (!wasmReady) {
    wasmReady = (async () => {
      // El módulo wasm se enlaza estáticamente: el runtime del Worker no permite
      // compilar wasm descargado en caliente.
      const mod: unknown = await import("@resvg/resvg-wasm/index_bg.wasm" as string);
      const candidate =
        mod && typeof mod === "object" && "default" in (mod as Record<string, unknown>)
          ? (mod as Record<string, unknown>)["default"]
          : mod;
      await initWasm(candidate as WebAssembly.Module);
    })().catch((e) => {
      wasmReady = null;
      throw e;
    });
  }
  return wasmReady;
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(binary);
}

/** Descarga la fotografía original y la convierte en data URL para satori. */
async function photoDataUrl(imageUrl: string): Promise<string> {
  const url = imageUrl.startsWith("/") ? `https://glamouryestilo.com${imageUrl}` : imageUrl;
  const res = await fetch(url, { headers: { "user-agent": "GlamourEstiloBot/1.0" } });
  if (!res.ok) throw new Error(`No se pudo descargar la fotografía (HTTP ${res.status}).`);
  const type = res.headers.get("content-type")?.split(";")[0] || "image/jpeg";
  return `data:${type};base64,${toBase64(new Uint8Array(await res.arrayBuffer()))}`;
}

function overlayBackground(overlay: DesignSpec["overlay"]): string | null {
  switch (overlay) {
    case "subtle-bottom":
      return "linear-gradient(to top, rgba(10,9,8,0.55), rgba(10,9,8,0) 52%)";
    case "subtle-top":
      return "linear-gradient(to bottom, rgba(10,9,8,0.5), rgba(10,9,8,0) 48%)";
    case "subtle-left":
      return "linear-gradient(to right, rgba(10,9,8,0.5), rgba(10,9,8,0) 55%)";
    case "subtle-right":
      return "linear-gradient(to left, rgba(10,9,8,0.5), rgba(10,9,8,0) 55%)";
    case "subtle-vignette":
      return "radial-gradient(120% 90% at 50% 45%, rgba(10,9,8,0) 42%, rgba(10,9,8,0.42) 100%)";
    default:
      return null;
  }
}

type Node = { type: string; props: Record<string, unknown> };

function el(type: string, style: Record<string, unknown>, children?: unknown): Node {
  return { type, props: children === undefined ? { style } : { style, children } };
}

function buildTree(design: DesignSpec, photo: string): Node {
  const fallbackInk: InkColor = design.accent === "ink" ? "ink" : "cream";
  const [v, h] = design.textZone.split("-");
  const overlay = overlayBackground(design.overlay);
  const isCenterLayout =
    design.layout === "D_EDITORIAL_CENTER" || design.layout === "E_MAGAZINE_COVER";

  const blockChildren: Node[] = [];

  if (design.kicker) {
    blockChildren.push(
      el(
        "div",
        {
          fontFamily: "Playfair Display",
          fontStyle: "italic",
          fontSize: 42,
          color: resolveColor(design.kickerColor, COLOR_HEX[fallbackInk]),
          textAlign: design.align,
          width: "100%",
        },
        design.kicker,
      ),
    );
  }

  if (isCenterLayout) {
    blockChildren.push(
      el("div", {
        width: 96,
        height: 1,
        backgroundColor: resolveColor(design.accent, COLOR_HEX.gold),
        opacity: 0.8,
        marginTop: 10,
        marginBottom: 10,
      }),
    );
  }

  for (const line of design.lines) {
    const isSans = line.style === "sans" || line.style === "sans-caps";
    const isCaps = line.style === "caps" || line.style === "sans-caps";
    const fontSize = isSans ? Math.round(SIZE_PX[line.size] * 0.72) : SIZE_PX[line.size];
    const trackingEm = isSans ? (isCaps ? 0.22 : 0.08) : isCaps ? 0.05 : 0.005;
    blockChildren.push(
      el(
        "div",
        {
          fontFamily: isSans ? "Manrope" : "Playfair Display",
          fontStyle: line.style === "italic" ? "italic" : "normal",
          fontWeight: isSans ? (isCaps ? 500 : 400) : isCaps ? 700 : 400,
          fontSize,
          lineHeight: line.size === "xxl" || line.size === "xl" ? 0.98 : 1.08,
          letterSpacing: Math.round(fontSize * trackingEm * 100) / 100,
          textTransform: isCaps ? "uppercase" : "none",
          color: resolveColor(line.color, COLOR_HEX[fallbackInk]),
          textAlign: design.align,
          width: "100%",
        },
        isCaps ? line.text.toUpperCase() : line.text,
      ),
    );
  }

  if (design.subhead) {
    blockChildren.push(
      el(
        "div",
        {
          marginTop: 18,
          fontFamily: "Manrope",
          fontWeight: 500,
          fontSize: 26,
          letterSpacing: 4,
          textTransform: "uppercase",
          color: resolveColor(design.subheadColor ?? design.accent, COLOR_HEX.gold),
          textAlign: design.align,
          width: "100%",
        },
        design.subhead.toUpperCase(),
      ),
    );
  }

  const layers: Node[] = [
    el("div", {
      position: "absolute",
      top: 0,
      left: 0,
      width: POST_W,
      height: POST_H,
      backgroundImage: `url(${photo})`,
      backgroundSize: design.crop.zoom > 1 ? `${Math.round(design.crop.zoom * 100)}%` : "cover",
      backgroundPosition: `${design.crop.focusX}% ${design.crop.focusY}%`,
      backgroundRepeat: "no-repeat",
      display: "flex",
    }),
  ];

  if (overlay) {
    layers.push(
      el("div", {
        position: "absolute",
        top: 0,
        left: 0,
        width: POST_W,
        height: POST_H,
        background: overlay,
        display: "flex",
      }),
    );
  }

  layers.push(
    el(
      "div",
      {
        position: "absolute",
        top: 0,
        left: 0,
        width: POST_W,
        height: POST_H,
        display: "flex",
        paddingTop: design.layout === "F_MINIMAL" ? 96 : 150,
        paddingBottom: design.layout === "F_MINIMAL" ? 96 : 150,
        paddingLeft: design.layout === "F_MINIMAL" ? 88 : 76,
        paddingRight: design.layout === "F_MINIMAL" ? 88 : 76,
        justifyContent: v === "top" ? "flex-start" : v === "bottom" ? "flex-end" : "center",
        alignItems: h === "left" ? "flex-start" : h === "right" ? "flex-end" : "center",
      },
      [
        el(
          "div",
          {
            width: TEXT_BLOCK_WIDTH[design.layout] ?? "80%",
            display: "flex",
            flexDirection: "column",
            alignItems:
              design.align === "center"
                ? "center"
                : design.align === "right"
                  ? "flex-end"
                  : "flex-start",
            gap: 10,
          },
          blockChildren,
        ),
      ],
    ),
  );

  return el(
    "div",
    {
      width: POST_W,
      height: POST_H,
      display: "flex",
      position: "relative",
      backgroundColor: COLOR_HEX.ink,
    },
    layers,
  );
}

/** Genera el JPEG 1080×1350 del post y lo devuelve en base64. */
export async function renderPostJpegBase64(
  imageUrl: string,
  design: DesignSpec,
): Promise<string> {
  const [photo, fontList] = await Promise.all([photoDataUrl(imageUrl), fonts()]);
  await ensureWasm();

  const svg = await satori(buildTree(design, photo) as unknown as React.ReactElement, {
    width: POST_W,
    height: POST_H,
    fonts: fontList as unknown as Parameters<typeof satori>[1]["fonts"],
  });

  const rendered = new Resvg(svg, { fitTo: { mode: "width", value: POST_W } }).render();
  const encoded = jpeg.encode(
    { data: rendered.pixels as unknown as Buffer, width: rendered.width, height: rendered.height },
    88,
  );
  rendered.free();
  return toBase64(new Uint8Array(encoded.data));
}
