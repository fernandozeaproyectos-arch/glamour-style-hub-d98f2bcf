import { jsPDF } from "jspdf";
import { categories } from "@/data/news";
import { formatRangeLabel, formatPublishDate, type MagazineArticle, type MagazineEdition } from "@/lib/magazine";
import { type MagazineAd } from "@/lib/magazine-ads";
import { buildFlow, type FlowBlock, type Metrics } from "@/lib/magazine-layout";
import { proposeCover, coverHeadline } from "@/lib/magazine-cover";
import logoBrandAsset from "@/assets/brand/logo-transparent.png.asset.json";
import { DEFAULT_FOCUS, focusFromSrc, type Focus } from "@/lib/subject-focus";


const catName = (slug: string) => categories.find((c) => c.slug === slug)?.name ?? slug;

/* ---------------- Paleta editorial: Glamour & Estilo ---------------- */
type RGB = [number, number, number];
/** Tinta casi negra: titulares y texto de máxima jerarquía. */
const INK: RGB = [9, 9, 9];
/** Dorado profundo: acentos secundarios, firmas y numeración. */
const DEEP: RGB = [154, 126, 68];
/** Dorado de marca: filetes, etiquetas y detalles de lujo. */
const GOLD: RGB = [199, 167, 107];
/** Gris cálido de apoyo para metadatos discretos. */
const GREY: RGB = [122, 114, 101];
/** Crema: fondos suaves de bloques editoriales. */
const SOFT: RGB = [243, 239, 233];
/** Marfil: base de página, más luminosa que el blanco puro. */
const IVORY: RGB = [250, 248, 246];
/** Filete sutil sobre fondos claros. */
const LINE: RGB = [225, 216, 198];
/** Cuerpo de texto: gris-tinta cálido, legible en bloques largos. */
const BODY: RGB = [42, 38, 34];

const W = 210;
const H = 297;
const M = 20;
const CW = W - M * 2;

/* ---------------- Utilidades ---------------- */

const imgCache = new Map<string, { data: string; w: number; h: number } | null>();

/** Descarga una imagen (con proxy same-origin de respaldo) y la normaliza a JPEG. */
async function loadImage(url: string): Promise<{ data: string; w: number; h: number } | null> {
  if (imgCache.has(url)) return imgCache.get(url) ?? null;

  // El proxy propio va primero: evita fallos de CORS con medios externos.
  const proxied = `/api/public/img?url=${encodeURIComponent(url)}`;
  const candidates = url.startsWith("http") ? [proxied, url] : [url, proxied];

  let result: { data: string; w: number; h: number } | null = null;

  for (const src of candidates) {
    try {
      const res = await fetch(src, { mode: src.startsWith("/") ? "same-origin" : "cors" });
      if (!res.ok) continue;
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = reject;
          el.src = objectUrl;
        });
        // Re-codificar a JPEG sobre fondo blanco (soporta webp/png/avif y evita
        // que jsPDF falle con formatos no soportados).
        const maxW = 1600;
        const scale = Math.min(1, maxW / (img.naturalWidth || maxW));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round((img.naturalWidth || maxW) * scale));
        canvas.height = Math.max(1, Math.round((img.naturalHeight || maxW) * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) continue;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        result = {
          data: canvas.toDataURL("image/jpeg", 0.92),
          w: canvas.width,
          h: canvas.height,
        };
        break;
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    } catch {
      /* intenta el siguiente candidato */
    }
  }

  imgCache.set(url, result);
  return result;
}

/** Carga una imagen conservando transparencia (PNG). Ideal para el logotipo. */
const pngCache = new Map<string, { data: string; w: number; h: number } | null>();
async function loadPng(url: string): Promise<{ data: string; w: number; h: number } | null> {
  if (pngCache.has(url)) return pngCache.get(url) ?? null;
  let result: { data: string; w: number; h: number } | null = null;
  for (const src of [url, `/api/public/img?url=${encodeURIComponent(url)}`]) {
    try {
      const res = await fetch(src);
      if (!res.ok) continue;
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = reject;
          el.src = objectUrl;
        });
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth || 1;
        canvas.height = img.naturalHeight || 1;
        const ctx = canvas.getContext("2d");
        if (!ctx) continue;
        ctx.drawImage(img, 0, 0);
        result = { data: canvas.toDataURL("image/png"), w: canvas.width, h: canvas.height };
        break;
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    } catch {
      /* siguiente candidato */
    }
  }
  pngCache.set(url, result);
  return result;
}


const MONTHS_ES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

/** "2026-07-14" -> "14 de julio de 2026" */
function longDate(value: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? "");
  if (!m) return value ?? "";
  return `${Number(m[3])} de ${MONTHS_ES[Number(m[2]) - 1]} de ${m[1]}`;
}

function alpha(doc: jsPDF, value: number) {
  const G = (doc as any).GState;
  if (G) doc.setGState(new G({ opacity: value }));
}

/**
 * Recorta la imagen al ratio exacto de la caja (object-fit: cover) usando canvas
 * y la dibuja sin desbordes. El recorte previo evita depender de clipping en PDF.
 */
async function drawCover(
  doc: jsPDF,
  img: { data: string; w: number; h: number },
  x: number,
  y: number,
  boxW: number,
  boxH: number,
  focus: Focus = DEFAULT_FOCUS,
) {
  const cropped = await cropToRatio(img, boxW / boxH, focus);
  doc.addImage(cropped, "JPEG", x, y, boxW, boxH, undefined, "FAST");
}

const cropCache = new Map<string, string>();

async function cropToRatio(
  img: { data: string; w: number; h: number },
  ratio: number,
  focus: Focus = DEFAULT_FOCUS,
): Promise<string> {
  const key = `${img.w}x${img.h}:${ratio.toFixed(4)}:${focus.x.toFixed(3)}:${focus.y.toFixed(3)}:${img.data.length}`;
  const hit = cropCache.get(key);
  if (hit) return hit;

  const el = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = img.data;
  });

  const srcRatio = el.naturalWidth / el.naturalHeight;
  let sw = el.naturalWidth;
  let sh = el.naturalHeight;
  if (srcRatio > ratio) sw = Math.round(el.naturalHeight * ratio);
  else sh = Math.round(el.naturalWidth / ratio);
  // Recorte centrado en el sujeto (object-position equivalente).
  const sx = Math.round(
    Math.min(Math.max(focus.x * el.naturalWidth - sw / 2, 0), el.naturalWidth - sw),
  );
  const sy = Math.round(
    Math.min(Math.max(focus.y * el.naturalHeight - sh / 2, 0), el.naturalHeight - sh),
  );

  const canvas = document.createElement("canvas");
  canvas.width = Math.min(1600, sw);
  canvas.height = Math.round(canvas.width / ratio);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(el, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  const out = canvas.toDataURL("image/jpeg", 0.92);
  cropCache.set(key, out);
  return out;
}



/** Degradado vertical simulado con bandas finas. */
function verticalGradient(doc: jsPDF, x: number, y: number, w: number, h: number, from: RGB, to: RGB) {
  const steps = 120;
  const sh = h / steps;
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    doc.setFillColor(
      Math.round(from[0] + (to[0] - from[0]) * t),
      Math.round(from[1] + (to[1] - from[1]) * t),
      Math.round(from[2] + (to[2] - from[2]) * t),
    );
    doc.rect(x, y + i * sh, w, sh + 0.5, "F");
  }
}

/** Velo oscuro degradado (para legibilidad sobre foto). */
function scrim(doc: jsPDF, y: number, h: number, maxOpacity = 0.9) {
  const steps = 120;
  const sh = h / steps;
  doc.setFillColor(7, 11, 24);
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    alpha(doc, t * t * maxOpacity);
    doc.rect(0, y + i * sh, W, sh * 1.02, "F");
  }
  alpha(doc, 1);
}

/** Velo degradado desde el borde superior (para la cabecera sobre foto). */
function topScrim(doc: jsPDF, h: number, maxOpacity = 0.55) {
  const steps = 90;
  const sh = h / steps;
  doc.setFillColor(7, 11, 24);
  for (let i = 0; i < steps; i++) {
    const t = 1 - i / (steps - 1);
    alpha(doc, t * t * maxOpacity);
    doc.rect(0, i * sh, W, sh * 1.02, "F");
  }
  alpha(doc, 1);
}


function eyebrow(doc: jsPDF, text: string, x: number, y: number, color: RGB, size = 7.2) {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(size);
  doc.setTextColor(...color);
  // tracking manual para el aire editorial
  let cx = x;
  for (const ch of text.toUpperCase()) {
    doc.text(ch, cx, y);
    cx += doc.getTextWidth(ch) + 0.75;
  }
  return cx;
}

function rule(doc: jsPDF, x: number, y: number, w: number, color: RGB, thickness = 0.5) {
  doc.setFillColor(...color);
  doc.rect(x, y, w, thickness, "F");
}

/* ---------------- Documento ---------------- */

export async function downloadEditionPdf(
  edition: MagazineEdition,
  articles: MagazineArticle[],
  ads: MagazineAd[] = [],
) {
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  doc.setProperties?.({
    title: `${edition.title} — Glamour & Estilo`,
    subject: edition.cover_theme ?? edition.title,
    author: "Glamour & Estilo",
    creator: "glamouryestilo.com",
  });

  const rangeLabel = formatRangeLabel(edition.range_start, edition.range_end);

  /* ============ 1. PORTADA (estilo revista internacional) ============ */
  // Fondo negro con gradiente dorado
  verticalGradient(doc, 0, 0, W, H * 0.5, [6, 6, 6], [74, 57, 29]);
  verticalGradient(doc, 0, H * 0.5, W, H * 0.5, [74, 57, 29], [5, 5, 5]);
  const proposal = proposeCover(articles);
  const coverSrc = edition.cover_image_url || proposal?.hero.image || null;
  const cover = coverSrc ? await loadImage(coverSrc) : null;
  const coverFocus = cover ? await focusFromSrc(cover.data) : DEFAULT_FOCUS;

  const MASTHEAD_TOP = 16;
  const MASTHEAD_H = 58;

  if (cover) {
    // Fotografía a sangre: cubre por completo la portada, con el personaje
    // destacado centrado en el lienzo.
    await drawCover(doc, cover, 0, 0, W, H, coverFocus);

    // Velos para legibilidad del logotipo y del bloque tipográfico inferior
    doc.setFillColor(5, 5, 5);
    for (let i = 0; i < 60; i++) {
      alpha(doc, ((60 - i) / 60) ** 2 * 0.7);
      doc.rect(0, (i * (H * 0.3)) / 60, W, (H * 0.3) / 60 + 0.4, "F");
    }
    alpha(doc, 1);
    scrim(doc, H * 0.5, H * 0.5, 0.97);
  } else {
    alpha(doc, 0.16);
    doc.setFillColor(...GOLD);
    for (let gy = 70; gy < H - 120; gy += 7) {
      for (let gx = M; gx <= W - M; gx += 7) doc.circle(gx, gy, 0.35, "F");
    }
    alpha(doc, 1);
  }

  // Cabecera: logotipo real de la marca, grande y translúcido
  const logo = await loadPng(logoBrandAsset.url);
  if (logo) {
    const ratio = logo.w / logo.h;
    let lh = MASTHEAD_H;
    let lw = lh * ratio;
    const maxW = W - M * 1.2;
    if (lw > maxW) {
      lw = maxW;
      lh = lw / ratio;
    }
    alpha(doc, 0.78);
    doc.addImage(logo.data, "PNG", (W - lw) / 2, MASTHEAD_TOP, lw, lh, undefined, "FAST");
    alpha(doc, 1);
  } else {
    doc.setFont("times", "bold");
    doc.setFontSize(40);
    doc.setTextColor(255, 255, 255);
    // Versalitas espaciadas a mano (sin fuente condensada disponible en jsPDF).
    const masthead = "GLAMOUR  &  ESTILO";
    let mcx = W / 2 - masthead.split("").reduce((a, ch) => a + doc.getTextWidth(ch) + 1.4, 0) / 2;
    for (const ch of masthead) {
      doc.text(ch, mcx, MASTHEAD_TOP + 26);
      mcx += doc.getTextWidth(ch) + 1.4;
    }
  }


  // Línea de cabecera bajo el logotipo (sobria: solo edición y fechas)
  const subY = MASTHEAD_TOP + MASTHEAD_H + 8;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.4);
  doc.setTextColor(226, 232, 244);
  const subText = `EDICIÓN ${String(edition.edition_number).padStart(2, "0")}  ·  ${rangeLabel.toUpperCase()}`;
  let subW = 0;
  for (const ch of subText) subW += doc.getTextWidth(ch) + 0.5;
  let scx = (W - subW) / 2;
  for (const ch of subText) {
    doc.text(ch, scx, subY);
    scx += doc.getTextWidth(ch) + 0.5;
  }


  /* --- Bloque tipográfico inferior --- */
  const FOOT_RULE_Y = H - 30;
  const coverlines = (proposal?.coverlines ?? []).slice(0, 3);
  const CL_STEP = 11.5;
  const clH = coverlines.length * CL_STEP;
  const clBottom = FOOT_RULE_Y - 12;
  const clFirstBaseline = clBottom - clH + 6;

  doc.setFont("times", "bold");
  const themeText = (
    edition.cover_theme ? coverHeadline(edition.cover_theme, 74) : (proposal?.headline ?? edition.title)
  ).toUpperCase();
  const HEAD_W = CW * 0.86;
  let titleSize = themeText.length > 60 ? 30 : themeText.length > 36 ? 36 : 42;
  doc.setFontSize(titleSize);
  let coverLines = doc.splitTextToSize(themeText, HEAD_W) as string[];
  while (coverLines.length > 3 && titleSize > 22) {
    titleSize -= 2;
    doc.setFontSize(titleSize);
    coverLines = doc.splitTextToSize(themeText, HEAD_W) as string[];
  }
  coverLines = coverLines.slice(0, 3);
  const lineH = titleSize * 0.36;
  const blockH = coverLines.length * lineH;

  const tagH = 5.6;
  const titleTop = (coverlines.length ? clFirstBaseline - 14 : clBottom) - blockH;
  const tagY = titleTop - tagH - 5;

  // Etiqueta roja de sección (referencia editorial)
  const tagText = (proposal ? catName(proposal.hero.category) : "EDICIÓN ESPECIAL").toUpperCase();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.4);
  const tagW = doc.getTextWidth(tagText) + 7;
  doc.setFillColor(196, 30, 45);
  doc.rect(M, tagY, tagW, tagH, "F");
  doc.setTextColor(255, 255, 255);
  doc.text(tagText, M + 3.5, tagY + 3.9);

  // Titular principal
  doc.setFont("times", "bold");
  doc.setFontSize(titleSize);
  doc.setTextColor(255, 255, 255);
  doc.text(coverLines, M, titleTop, { lineHeightFactor: 1.0, baseline: "top" });

  // Llamadas secundarias
  if (coverlines.length) {
    let ly = clFirstBaseline;
    coverlines.forEach((c) => {
      doc.setFillColor(...GOLD);
      doc.rect(M, ly - 2.8, 1.2, 8, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(6.2);
      doc.setTextColor(...GOLD);
      doc.text(catName(c.category).toUpperCase(), M + 4.2, ly);
      doc.setFont("times", "italic");
      doc.setFontSize(8.6);
      doc.setTextColor(238, 234, 226);
      doc.text(coverHeadline(c.title, 58), M + 4.2, ly + 4.8);
      ly += CL_STEP;
    });
  }

  // Pie de portada
  alpha(doc, 0.5);
  rule(doc, M, FOOT_RULE_Y, CW, [255, 255, 255], 0.3);
  alpha(doc, 1);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.6);
  doc.setTextColor(255, 255, 255);
  doc.text("GLAMOURYESTILO.COM", M, FOOT_RULE_Y + 8);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(190, 199, 216);
  doc.text(formatPublishDate(edition.publish_date), W - M, FOOT_RULE_Y + 8, {
    align: "right",
  });



  /* ============ 2. ÍNDICE (paginado) ============ */
  // Se calcula primero cuántas páginas ocupa el índice para numerar bien las notas.
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  const indexEntries = articles.map((a) => ({
    article: a,
    lines: (doc.splitTextToSize(a.title, CW - 30) as string[]).slice(0, 2),
  }));
  const entryHeight = (e: { lines: string[] }) => e.lines.length * 5.4 + 8.5;

  const INDEX_TOP = 62;
  const INDEX_BOTTOM = H - 28;
  const indexPages: (typeof indexEntries)[] = [];
  {
    let page: typeof indexEntries = [];
    let y = INDEX_TOP;
    for (const e of indexEntries) {
      const h = entryHeight(e);
      if (y + h > INDEX_BOTTOM && page.length) {
        indexPages.push(page);
        page = [];
        y = INDEX_TOP;
      }
      page.push(e);
      y += h;
    }
    if (page.length) indexPages.push(page);
    if (!indexPages.length) indexPages.push([]);
  }

  /* ---- Métrica real del PDF: alimenta el motor de maquetación compartido ---- */
  const CONTENT_TOP = 18;
  const CONTENT_BOTTOM = H - 20;
  const U = CONTENT_BOTTOM - CONTENT_TOP;
  const BODY_SIZE = 9.6;
  const LEAD = 5.0;
  const PARA_GAP = 2.4;
  const COL_GAP = 8;
  const COL_W = (CW - COL_GAP) / 2;
  const IMG_MM = 84;

  const wrap = (t: string, w: number, size: number, style: "normal" | "bold" = "normal", family: "helvetica" | "times" = "helvetica") => {
    doc.setFont(family, style);
    doc.setFontSize(size);
    return doc.splitTextToSize(t, w) as string[];
  };
  /** Medida del cuerpo editorial: siempre en serif (times), coherente con el dibujado. */
  const wrapBody = (t: string, w: number, size: number) => wrap(t, w, size, "normal", "times");

  const titleOf = (a: MagazineArticle, lead: boolean) => {
    const len = a.title.length;
    const size = lead ? (len > 90 ? 17 : len > 55 ? 20 : 23) : len > 90 ? 13.5 : len > 55 ? 15 : 17;
    const lines = ((): string[] => {
      doc.setFont("times", "bold");
      doc.setFontSize(size);
      return doc.splitTextToSize(a.title, CW) as string[];
    })();
    return { size, lines, leadH: size * 0.42 };
  };

  const metrics: Metrics = {
    imageH: IMG_MM / U,
    headH: (a, lead) => {
      const t = titleOf(a, lead);
      return (6 + t.lines.length * t.leadH + 12) / U;
    },
    contHeadH: 13 / U,
    lineH: (c) => (c === 2 ? LEAD / 2 : LEAD) / U,
    paraH: (text, c) => {
      const lines = wrapBody(text, c === 2 ? COL_W : CW, BODY_SIZE).length;
      // +3 % de holgura: preferimos sobreestimar antes que desbordar la caja.
      const mm = (lines * LEAD + PARA_GAP) * 1.03;
      return (c === 2 ? mm / 2 : mm) / U;
    },
    tailH: 11 / U,
  };

  // La revista no lleva espacios publicitarios.
  const pool: MagazineAd[] = [];
  void ads;

  // Las fotos se resuelven ANTES de componer: si una imagen no carga, la nota se
  // maqueta con una plantilla sin foto y nunca se reserva un hueco vacío.
  const resolved = await Promise.all(articles.map((a) => (a.image ? loadImage(a.image) : null)));
  const arts: MagazineArticle[] = articles.map((a, i) => (a.image && !resolved[i] ? { ...a, image: null } : a));
  const imgOf = new Map<string, { data: string; w: number; h: number }>();
  arts.forEach((a, i) => {
    if (a.image && resolved[i]) imgOf.set(a.slug, resolved[i]!);
  });

  const flow = buildFlow(arts, pool, 2 + indexPages.length, metrics);
  const pageOfSlug = (slug: string) => flow.startPageOf[slug] ?? 2 + indexPages.length;

  let counter = 0;
  indexPages.forEach((page, pi) => {
    doc.addPage();
    doc.setFillColor(...IVORY);
    doc.rect(0, 0, W, H, "F");
    verticalGradient(doc, 0, 0, W, 44, [20, 18, 15], [9, 9, 9]);
    doc.setFillColor(...GOLD);
    doc.rect(0, 44, W, 0.9, "F");

    eyebrow(doc, "En esta edición", M, 22, [255, 255, 255], 9);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.6);
    doc.setTextColor(198, 208, 226);
    doc.text(`${rangeLabel}${indexPages.length > 1 ? `  ·  ${pi + 1}/${indexPages.length}` : ""}`, M, 31);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.4);
    doc.setTextColor(255, 255, 255);
    doc.text(`EDICIÓN ${edition.edition_number}`, W - M, 31, { align: "right" });

    let y = INDEX_TOP;
    page.forEach((e) => {
      const idx = counter++;
      const isFirst = idx === 0;

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(...GOLD);
      doc.text(String(idx + 1).padStart(2, "0"), M, y);

      doc.setFont("times", "bold");
      doc.setFontSize(isFirst ? 13 : 11.5);
      doc.setTextColor(...INK);
      doc.text(e.lines, M + 12, y, { lineHeightFactor: 1.18 });

      const lastLineY = y + (e.lines.length - 1) * 5.4;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.4);
      doc.setTextColor(...GREY);
      doc.text(catName(e.article.category).toUpperCase(), M + 12, lastLineY + 5.2);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(...DEEP);
      doc.text(String(pageOfSlug(e.article.slug)), W - M, y, { align: "right" });

      y += entryHeight(e);
      doc.setFillColor(...LINE);
      doc.rect(M, y - 4.6, CW, 0.25, "F");
    });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(...GREY);
    doc.text("glamouryestilo.com", M, H - 12);
    doc.text(String(2 + pi), W - M, H - 12, { align: "right" });
  });

  /* ============ 3. INTERIORES (misma composición que el flipbook) ============ */

  const AD_PALETTE: Record<string, { from: RGB; to: RGB; accent: RGB }> = {
    ink: { from: [20, 18, 15], to: [7, 6, 5], accent: GOLD },
    gold: { from: [46, 36, 18], to: [16, 12, 6], accent: GOLD },
    glam: { from: [38, 20, 26], to: [16, 8, 11], accent: [214, 178, 190] },
    paper: { from: [244, 240, 231], to: [233, 226, 210], accent: DEEP },
  };

  const drawTail = (a: MagazineArticle, y: number) => {
    rule(doc, M, y, 16, GOLD, 1);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.6);
    doc.setTextColor(...DEEP);
    const label = "Leer la nota completa en glamouryestilo.com";
    doc.text(label, M, y + 6.4);
    doc.link(M, y + 2.4, doc.getTextWidth(label), 6, {
      url: `https://glamouryestilo.com/noticia/${a.slug}`,
    });
  };

  const drawArticleBlock = async (
    b: Extract<FlowBlock, { kind: "article" }>,
    top: number,
    band: number,
  ) => {
    const a = b.article;
    let y = top;
    const bottom = top + band;

    if (b.withImage) {
      const img = imgOf.get(a.slug);
      if (img) {
        await drawCover(doc, img, M, y, CW, IMG_MM);
        doc.setFillColor(7, 11, 24);
        for (let s = 0; s < 26; s++) {
          alpha(doc, (s / 25) * 0.5);
          doc.rect(M, y + IMG_MM - 26 + s, CW, 1.1, "F");
        }
        alpha(doc, 1);
        eyebrow(doc, catName(a.category), M + 5, y + IMG_MM - 6, [255, 255, 255], 7);
        y += IMG_MM + 7;
      }
    }

    if (b.continued) {
      doc.setFillColor(...SOFT);
      doc.rect(M, y, CW, 9, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(...INK);
      const t = wrap(a.title, CW - 48, 8, "bold");
      doc.text(t.length > 1 ? `${t[0].replace(/[\s,;:.]+$/, "")}…` : t[0], M + 3, y + 6);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(6.8);
      doc.setTextColor(...GREY);
      doc.text(`VIENE DE LA PÁG. ${b.continuesFrom}`, W - M - 3, y + 6, { align: "right" });
      y += 13;
    } else {
      if (!b.withImage || !imgOf.has(a.slug)) {
        eyebrow(doc, catName(a.category), M, y + 4, DEEP, 7);
        y += 6;
      }
      const t = titleOf(a, b.dropCap);
      doc.setFont("times", "bold");
      doc.setFontSize(t.size);
      doc.setTextColor(...INK);
      doc.text(t.lines, M, y, { lineHeightFactor: 1.1, baseline: "top" });
      y += t.lines.length * t.leadH + 4;
      rule(doc, M, y, 16, GOLD, 1);
      y += 5;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.6);
      doc.setTextColor(...DEEP);
      doc.text(a.author, M, y);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(...GREY);
      doc.text(longDate(a.date), W - M, y, { align: "right" });
      y += 5;
    }

    // Flujo real del texto: se corta en líneas y se reparte equilibrado.
    type L = { text: string; gap: number };
    const colW = b.columns === 2 ? COL_W : CW;
    const lines: L[] = [];
    b.paragraphs.forEach((p, pi) => {
      wrapBody(p, colW, BODY_SIZE).forEach((text, li) =>
        lines.push({ text, gap: li === 0 && pi > 0 ? PARA_GAP : 0 }),
      );
    });

    const tailSpace = b.last ? 13 : 0;
    const textBottom = bottom - tailSpace;
    const avail = Math.max(LEAD, textBottom - y);
    const heights = lines.map((l) => l.gap + LEAD);
    const totalH = heights.reduce((acc, h) => acc + h, 0);

    // Corte equilibrado: ninguna columna rebasa la caja y nada se pierde.
    let cols: L[][];
    if (b.columns === 2) {
      const target = Math.min(avail, totalH / 2);
      let cut = 0;
      let acc = 0;
      while (cut < lines.length && (acc === 0 || acc + heights[cut] <= target)) {
        acc += heights[cut];
        cut += 1;
      }
      cols = [lines.slice(0, cut), lines.slice(cut)];
    } else {
      cols = [lines];
    }

    // Ajuste fino: nada de texto perdido. Primero se reequilibran las columnas
    // y, si aún sobra una línea, se comprime levemente el interlineado.
    const colHeight = (col: L[], f = 1) => col.reduce((acc, l) => acc + (l.gap + LEAD) * f, 0);
    if (cols.length === 2) {
      while (cols[0].length > 1 && colHeight(cols[0]) > avail) {
        cols[1].unshift(cols[0].pop() as L);
      }
    }
    const worst = Math.max(...cols.map((c) => colHeight(c)), 1);
    const factor = worst > avail ? Math.max(0.82, avail / worst) : 1;
    const lead = LEAD * factor;


    doc.setFont("times", "normal");
    doc.setFontSize(BODY_SIZE * (factor < 1 ? 0.98 : 1));
    doc.setTextColor(...BODY);
    let maxY = y;
    cols.forEach((col, c) => {
      let cy = y;
      const x = M + c * (colW + COL_GAP);
      col.forEach((line) => {
        cy += line.gap * factor;
        if (cy + lead > textBottom + 0.6) return;
        doc.text(line.text, x, cy, { baseline: "top", maxWidth: colW });
        cy += lead;
      });
      maxY = Math.max(maxY, cy);
    });


    if (b.columns === 2 && cols[1]?.length) {
      doc.setFillColor(...LINE);
      doc.rect(M + COL_W + COL_GAP / 2, y, 0.2, Math.max(0, maxY - y), "F");
    }

    if (b.last) drawTail(a, Math.min(maxY + 4, bottom - 9));
  };

  const drawAdBlock = async (ad: MagazineAd, top: number, band: number) => {
    const full = band > U * 0.85;
    const x = full ? 0 : M;
    const w = full ? W : CW;
    const y = full ? 0 : top;
    const h = full ? H : band;
    const pal = AD_PALETTE[ad.theme ?? "ink"] ?? AD_PALETTE.ink;

    verticalGradient(doc, x, y, w, h, pal.from, pal.to);
    if (ad.image_url) {
      const img = await loadImage(ad.image_url);
      if (img) {
        await drawCover(doc, img, x, y, w, h);
        doc.setFillColor(7, 11, 24);
        for (let s = 0; s < 40; s++) {
          alpha(doc, 0.25 + (s / 39) * 0.6);
          doc.rect(x, y + h - 40 + s, w, 1.1, "F");
        }
        alpha(doc, 1);
      }
    }
    doc.setFillColor(...GOLD);
    doc.rect(x, y, w, 1.2, "F");

    const px = x + (full ? M : 8);
    const pw = w - (full ? M * 2 : 16);
    const light = (ad.theme ?? "ink") === "paper";
    const fg: RGB = light ? INK : [255, 255, 255];
    const sub: RGB = light ? GREY : [208, 216, 232];

    eyebrow(doc, ad.house ? ad.kicker : "Publicidad", px, y + 10, pal.accent, full ? 7.4 : 6.4);

    let hlSize = full ? 30 : band > U * 0.42 ? 20 : band > U * 0.3 ? 15 : 12.5;
    let hl = wrap(ad.headline, pw, hlSize, "bold");
    while (hl.length * hlSize * 0.42 > h - 42 && hlSize > 9) {
      hlSize -= 1;
      hl = wrap(ad.headline, pw, hlSize, "bold");
    }
    const hlLead = hlSize * 0.42;

    const bodySize = full ? 10.5 : 8.4;
    const bodyLines = ad.body ? wrap(ad.body, pw * 0.92, bodySize) : [];
    const bodyLead = bodySize * 0.52;

    const ctaY = y + h - (full ? 30 : 10);
    const blockBottom = ctaY - (full ? 16 : 7);
    const showBody = bodyLines.length > 0 && blockBottom - (y + 18) > hl.length * hlLead + bodyLines.length * bodyLead + 6;
    const bodyTop = blockBottom - (showBody ? bodyLines.length * bodyLead : 0);
    const hlTop = Math.max(y + 16, bodyTop - (showBody ? 6 : 0) - hl.length * hlLead);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(hlSize);
    doc.setTextColor(...fg);
    doc.text(hl, px, hlTop, { lineHeightFactor: 1.05, baseline: "top" });

    if (showBody) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(bodySize);
      doc.setTextColor(...sub);
      doc.text(bodyLines, px, bodyTop, { lineHeightFactor: 1.3, baseline: "top" });
    }

    alpha(doc, light ? 0.35 : 0.4);
    rule(doc, px, ctaY - 5, pw, light ? INK : [255, 255, 255], 0.3);
    alpha(doc, 1);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(full ? 8.4 : 7.2);
    doc.setTextColor(...pal.accent);
    doc.text(ad.cta.toUpperCase(), px, ctaY);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(full ? 8 : 6.8);
    doc.setTextColor(...sub);
    doc.text(ad.name, x + w - (full ? M : 8), ctaY, { align: "right" });
    doc.link(x, y, w, h, { url: ad.url });
  };

  const drawFillerBlock = (
    b: Extract<FlowBlock, { kind: "filler" }>,
    top: number,
    band: number,
  ) => {
    if (b.variant === "quote") {
      doc.setFillColor(...SOFT);
      doc.rect(M, top, CW, band, "F");
      doc.setFillColor(...GOLD);
      doc.rect(M, top, 1.4, band, "F");
      const size = band > 40 ? 15 : band > 26 ? 12.5 : 10.5;
      const lines = wrap(`“${b.text}”`, CW - 22, size, "bold");
      doc.setTextColor(...INK);
      doc.setFontSize(size);
      const th = lines.length * size * 0.46;
      const ty = top + Math.max(8, (band - th - 8) / 2);
      doc.text(lines, M + 10, ty, { lineHeightFactor: 1.2, baseline: "top" });
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.2);
      doc.setTextColor(...GREY);
      doc.text(b.source.toUpperCase(), M + 10, ty + th + 5);
      return;
    }
    verticalGradient(doc, M, top, CW, band, [26, 22, 17], [9, 9, 9]);
    eyebrow(doc, `El dato · ${catName(b.source)}`, M + 10, top + 11, GOLD, 6.6);
    const size = band > 40 ? 13 : 10.5;
    const lines = wrap(b.text, CW - 22, size, "normal");
    doc.setTextColor(240, 244, 252);
    doc.setFontSize(size);
    doc.text(lines.slice(0, Math.floor((band - 22) / (size * 0.5))), M + 10, top + 18, {
      lineHeightFactor: 1.3,
      baseline: "top",
    });
  };

  const drawFooter = (section: string, pageNumber: number) => {
    doc.setFillColor(...LINE);
    doc.rect(M, H - 15, CW, 0.25, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.6);
    doc.setTextColor(...DEEP);
    doc.text("GLAMOUR & ESTILO", M, H - 10);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...GREY);
    doc.text(`Edición ${edition.edition_number} · ${section}`, W / 2, H - 10, { align: "center" });
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...INK);
    doc.setFontSize(8);
    doc.text(String(pageNumber), W - M, H - 10, { align: "right" });
  };

  for (const [pi, page] of flow.pages.entries()) {
    doc.addPage();
    doc.setFillColor(...IVORY);
    doc.rect(0, 0, W, H, "F");

    // Reparto proporcional del espacio real: nunca sobra ni falta caja.
    const total = page.blocks.reduce((acc, b) => acc + b.height, 0) || 1;
    const scale = total > 1 ? 1 / total : 1;
    const slack = total < 1 ? (1 - total) * U : 0;
    let y = CONTENT_TOP;

    for (const [bi, block] of page.blocks.entries()) {
      const isLast = bi === page.blocks.length - 1;
      let band = block.height * scale * U;
      if (isLast) band = CONTENT_BOTTOM - y;
      else if (slack > 0) band += (block.height / total) * slack;

      if (block.kind === "article") await drawArticleBlock(block, y, band);
      else if (block.kind === "ad") await drawAdBlock(block.ad, y, band);
      else drawFillerBlock(block, y, band);

      y += band;
    }

    const firstArticle = page.blocks.find((b) => b.kind === "article") as
      | Extract<FlowBlock, { kind: "article" }>
      | undefined;
    const fullBleedAd =
      page.blocks.length === 1 && page.blocks[0].kind === "ad" && page.blocks[0].height * U > U * 0.85;
    if (!fullBleedAd) {
      const label = firstArticle ? catName(firstArticle.article.category) : "Espacio institucional";
      drawFooter(label.charAt(0).toUpperCase() + label.slice(1).toLowerCase(), 2 + indexPages.length + pi);
    }
  }





  /* ============ 4. CONTRAPORTADA: página de casa de la revista ============ */
  doc.addPage();
  verticalGradient(doc, 0, 0, W, H, [18, 16, 13], [6, 5, 4]);
  doc.setFillColor(...GOLD);
  doc.rect(0, 0, W, 1.4, "F");
  doc.rect(0, H - 1.4, W, 1.4, "F");

  const cy = H / 2 - 26;

  // Cabecera tipográfica en versalitas espaciadas, coherente con la portada.
  doc.setFont("times", "bold");
  doc.setFontSize(24);
  doc.setTextColor(255, 255, 255);
  const backTitle = "GLAMOUR  &  ESTILO";
  let bcx = W / 2 - backTitle.split("").reduce((a, ch) => a + doc.getTextWidth(ch) + 1.6, 0) / 2;
  for (const ch of backTitle) {
    doc.text(ch, bcx, cy);
    bcx += doc.getTextWidth(ch) + 1.6;
  }

  rule(doc, W / 2 - 12, cy + 12, 24, GOLD, 0.7);

  doc.setFont("times", "italic");
  doc.setFontSize(12.5);
  doc.setTextColor(...GOLD);
  doc.text("Moda, belleza y estilo de vida, contados con criterio.", W / 2, cy + 24, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(214, 208, 196);
  doc.text(
    doc.splitTextToSize(
      "Pasarelas, certámenes y las protagonistas del glamour latinoamericano, en una edición quincenal pensada para leerse despacio.",
      CW - 30,
    ) as string[],
    W / 2,
    cy + 36,
    { align: "center", lineHeightFactor: 1.55 },
  );

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.6);
  doc.setTextColor(255, 255, 255);
  doc.text("GLAMOURYESTILO.COM", W / 2, H - 42, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.2);
  doc.setTextColor(...GREY);
  doc.text(
    `Edición ${edition.edition_number} · ${rangeLabel}  ·  © ${new Date().getFullYear()} Glamour & Estilo`,
    W / 2,
    H - 34,
    { align: "center" },
  );

  doc.save(`${edition.slug}.pdf`);
}
