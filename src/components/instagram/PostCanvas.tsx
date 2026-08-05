import { forwardRef } from "react";
import logoAsset from "@/assets/brand/logo-ig.png.asset.json";

import {
  COLOR_HEX,
  resolveColor,
  POST_H,
  POST_W,
  type DesignSpec,
  type InkColor,
  type LineSize,
  type TextLine,
} from "@/lib/instagram/types";

const SIZE_PX: Record<LineSize, number> = {
  xs: 32,
  sm: 48,
  md: 76,
  lg: 116,
  xl: 158,
  xxl: 216,
};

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

function zoneStyle(zone: string): React.CSSProperties {
  const [v, h] = zone.split("-");
  return {
    justifyContent: v === "top" ? "flex-start" : v === "bottom" ? "flex-end" : "center",
    alignItems: h === "left" ? "flex-start" : h === "right" ? "flex-end" : "center",
  };
}

function overlayStyle(overlay: DesignSpec["overlay"]): React.CSSProperties | null {
  switch (overlay) {
    case "subtle-bottom":
      return { background: "linear-gradient(to top, rgba(10,9,8,0.55), rgba(10,9,8,0) 52%)" };
    case "subtle-top":
      return { background: "linear-gradient(to bottom, rgba(10,9,8,0.5), rgba(10,9,8,0) 48%)" };
    case "subtle-left":
      return { background: "linear-gradient(to right, rgba(10,9,8,0.5), rgba(10,9,8,0) 55%)" };
    case "subtle-right":
      return { background: "linear-gradient(to left, rgba(10,9,8,0.5), rgba(10,9,8,0) 55%)" };
    case "subtle-vignette":
      return {
        background:
          "radial-gradient(120% 90% at 50% 45%, rgba(10,9,8,0) 42%, rgba(10,9,8,0.42) 100%)",
      };
    default:
      return null;
  }
}

function Line({ line, align, fallback }: { line: TextLine; align: string; fallback: InkColor }) {
  const isSans = line.style === "sans" || line.style === "sans-caps";
  const isCaps = line.style === "caps" || line.style === "sans-caps";
  return (
    <div
      style={{
        fontFamily: isSans
          ? "'Manrope', system-ui, sans-serif"
          : "'Playfair Display', 'Bodoni Moda', Georgia, serif",
        fontStyle: line.style === "italic" ? "italic" : "normal",
        fontWeight: isSans ? 400 : isCaps ? 500 : line.style === "italic" ? 500 : 400,
        fontSize: isSans ? SIZE_PX[line.size] * 0.72 : SIZE_PX[line.size],
        lineHeight: line.size === "xxl" || line.size === "xl" ? 0.94 : 1.06,
        letterSpacing: isSans
          ? isCaps
            ? "0.22em"
            : "0.08em"
          : isCaps
            ? "0.05em"
            : line.size === "xxl"
              ? "-0.005em"
              : "0.005em",
        textTransform: isCaps ? "uppercase" : "none",
        color: resolveColor(line.color, COLOR_HEX[fallback]),
        textAlign: align as "left",
        textShadow: "0 2px 26px rgba(10,9,8,0.22)",
        width: "100%",
      }}
    >
      {line.text}
    </div>
  );
}

function Branding({ design }: { design: DesignSpec }) {
  const [v, h] = design.branding.position.split("-");
  const accent = resolveColor(design.accent, COLOR_HEX.gold);
  return (
    <div
      style={{
        position: "absolute",
        top: v === "top" ? 72 : undefined,
        bottom: v === "bottom" ? 72 : undefined,
        left: h === "left" ? 76 : h === "center" ? 0 : undefined,
        right: h === "right" ? 76 : h === "center" ? 0 : undefined,
        width: h === "center" ? "100%" : undefined,
        display: "flex",
        flexDirection: "column",
        alignItems: h === "right" ? "flex-end" : h === "center" ? "center" : "flex-start",
        gap: 10,
      }}
    >
      <img
        src={logoAsset.url}
        alt="Glamour & Estilo"
        crossOrigin="anonymous"
        style={{
          width: 300,
          height: "auto",
          display: "block",
          filter:
            design.accent === "ink"
              ? "brightness(0.35) saturate(1.1)"
              : "drop-shadow(0 2px 18px rgba(10,9,8,0.35))",
        }}
      />
      {design.branding.showTagline && (
        <div
          style={{
            fontFamily: "'Manrope', system-ui, sans-serif",
            fontSize: 12,
            letterSpacing: "0.28em",
            textTransform: "uppercase",
            color: accent,
            opacity: 0.9,
          }}
        >
          glamouryestilo.com
        </div>
      )}
    </div>
  );
}


interface Props {
  imageSrc: string;
  design: DesignSpec;
  /** Escala de presentación. 1 = 1080×1350 real. */
  scale?: number;
}

/** Lienzo real de 1080 × 1350 px. El preview solo lo escala visualmente. */
export const PostCanvas = forwardRef<HTMLDivElement, Props>(function PostCanvas(
  { imageSrc, design, scale = 1 },
  ref,
) {
  const overlay = overlayStyle(design.overlay);
  const fallbackInk: InkColor = design.accent === "ink" ? "ink" : "cream";
  const isCenterLayout =
    design.layout === "D_EDITORIAL_CENTER" || design.layout === "E_MAGAZINE_COVER";

  return (
    <div
      style={{
        width: POST_W * scale,
        height: POST_H * scale,
        overflow: "hidden",
        flex: "none",
      }}
    >
      <div
        ref={ref}
        style={{
          width: POST_W,
          height: POST_H,
          position: "relative",
          overflow: "hidden",
          background: COLOR_HEX.ink,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
        }}
      >
        <img
          src={imageSrc}
          alt=""
          crossOrigin="anonymous"
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "cover",
            objectPosition: `${design.crop.focusX}% ${design.crop.focusY}%`,
            transform: `scale(${design.crop.zoom})`,
            transformOrigin: `${design.crop.focusX}% ${design.crop.focusY}%`,
            filter: `brightness(${design.image.brightness}) contrast(${design.image.contrast}) saturate(${design.image.saturation})`,
          }}
        />

        {overlay && <div style={{ position: "absolute", inset: 0, ...overlay }} />}

        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            padding: design.layout === "F_MINIMAL" ? "96px 88px" : "150px 76px",
            ...zoneStyle(design.textZone),
          }}
        >
          <div
            style={{
              width: TEXT_BLOCK_WIDTH[design.layout] ?? "80%",
              maxWidth: "88%",
              display: "flex",
              flexDirection: "column",
              alignItems:
                design.align === "center"
                  ? "center"
                  : design.align === "right"
                    ? "flex-end"
                    : "flex-start",
              gap: 10,
            }}
          >
            {design.categoryLabel && (
              <div
                style={{
                  fontFamily: "'Manrope', system-ui, sans-serif",
                  fontSize: 15,
                  letterSpacing: "0.36em",
                  textTransform: "uppercase",
                  color: resolveColor(
                    design.categoryColor ?? design.accent,
                    COLOR_HEX.gold,
                  ),
                  marginBottom: 6,
                }}
              >
                {design.categoryLabel}
              </div>
            )}

            {design.kicker && (
              <div
                style={{
                  fontFamily: "'Playfair Display', Georgia, serif",
                  fontSize: 42,
                  fontStyle: "italic",
                  color: resolveColor(design.kickerColor, COLOR_HEX[fallbackInk]),
                  textAlign: design.align,
                  width: "100%",
                }}
              >
                {design.kicker}
              </div>
            )}

            {isCenterLayout && (
              <div
                style={{
                  width: 96,
                  height: 1,
                  background: resolveColor(design.accent, COLOR_HEX.gold),
                  opacity: 0.8,
                  margin: design.align === "center" ? "10px auto" : "10px 0",
                }}
              />
            )}

            {design.lines.map((line, i) => (
              <Line key={i} line={line} align={design.align} fallback={fallbackInk} />
            ))}

            {design.subhead && (
              <div
                style={{
                  marginTop: 18,
                  fontFamily: "'Manrope', system-ui, sans-serif",
                  fontSize: 26,
                  letterSpacing: "0.16em",
                  textTransform: "uppercase",
                  color: resolveColor(
                    design.subheadColor ?? design.accent,
                    COLOR_HEX.gold,
                  ),
                  textAlign: design.align,
                  width: "100%",
                }}
              >
                {design.subhead}
              </div>
            )}
          </div>
        </div>

        <Branding design={design} />
      </div>
    </div>
  );
});
