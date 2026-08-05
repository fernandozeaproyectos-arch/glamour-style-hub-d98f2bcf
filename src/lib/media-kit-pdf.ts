import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import logoAsset from "@/assets/logo-glamour-estilo.png.asset.json";

/**
 * Media Kit 2026 — Stripe / Apple inspired.
 * Clean, corporate, premium. Light background, bold sans headings,
 * subtle color gradient accents. A4 portrait.
 */

// Palette
const INK = "#0A0A0A";
const NEAR_BLACK = "#171717";
const NEUTRAL_500 = "#737373";
const NEUTRAL_400 = "#a3a3a3";
const NEUTRAL_200 = "#e5e5e5";
const NEUTRAL_100 = "#f5f5f5";
const NEUTRAL_50  = "#fafafa";
const WHITE = "#ffffff";
const ACCENT = "#c9a24a";       // gold (logo)
const ACCENT_2 = "#e9c877";     // light gold
const ACCENT_3 = "#8a6a2a";     // deep gold
const GOLD = "#c9a24a";
const GOLD_LIGHT = "#e9c877";
const GOLD_DEEP = "#8a6a2a";
const EMERALD = "#c9a24a";

// A4 mm
const W = 210;
const H = 297;
const M = 18;

function hex(c: string): [number, number, number] {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

async function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

interface Ctx { doc: jsPDF; logo: HTMLImageElement; page: number }

function fillPage(doc: jsPDF, color: string) {
  doc.setFillColor(...hex(color));
  doc.rect(0, 0, W, H, "F");
}

function text(
  doc: jsPDF,
  s: string,
  x: number,
  y: number,
  opts: { size?: number; color?: string; font?: "helvetica" | "times"; style?: "normal" | "bold" | "italic"; align?: "left" | "center" | "right"; charSpace?: number; maxWidth?: number } = {}
) {
  doc.setTextColor(...hex(opts.color ?? INK));
  doc.setFont(opts.font ?? "helvetica", opts.style ?? "normal");
  doc.setFontSize(opts.size ?? 10);
  const options: any = {};
  if (opts.align) options.align = opts.align;
  if (opts.charSpace !== undefined) options.charSpace = opts.charSpace;
  if (opts.maxWidth) {
    const lines = doc.splitTextToSize(s, opts.maxWidth);
    doc.text(lines, x, y, options);
    return y + lines.length * (opts.size ?? 10) * 0.42;
  }
  doc.text(s, x, y, options);
  return y + (opts.size ?? 10) * 0.42;
}

function rule(doc: jsPDF, y: number, color = NEUTRAL_200, x1 = M, x2 = W - M, w = 0.15) {
  doc.setDrawColor(...hex(color));
  doc.setLineWidth(w);
  doc.line(x1, y, x2, y);
}

function eyebrow(doc: jsPDF, s: string, y: number, color = NEUTRAL_500) {
  text(doc, s.toUpperCase(), M, y, { size: 7.5, color, style: "bold", charSpace: 1.6 });
}

// Simulated gradient bar composed of many thin vertical rects.
function gradientBar(doc: jsPDF, x: number, y: number, w: number, h: number, stops: string[]) {
  const steps = 60;
  const cols = stops.map(hex);
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    const seg = t * (cols.length - 1);
    const idx = Math.floor(seg);
    const localT = seg - idx;
    const a = cols[idx];
    const b = cols[Math.min(idx + 1, cols.length - 1)];
    const r = Math.round(a[0] + (b[0] - a[0]) * localT);
    const g = Math.round(a[1] + (b[1] - a[1]) * localT);
    const bl = Math.round(a[2] + (b[2] - a[2]) * localT);
    doc.setFillColor(r, g, bl);
    doc.rect(x + (w / steps) * i, y, w / steps + 0.15, h, "F");
  }
}

function drawFooter(ctx: Ctx, dark = false) {
  const { doc, page } = ctx;
  const fg = dark ? NEUTRAL_400 : NEUTRAL_500;
  rule(ctx.doc, H - M - 6, dark ? "#262626" : NEUTRAL_200);
  text(doc, "Glamour & Estilo — Media Kit 2026", M, H - M, { size: 7.5, color: fg });
  text(doc, `${String(page).padStart(2, "0")}`, W - M, H - M, { size: 7.5, color: fg, align: "right" });
}

function newPage(ctx: Ctx, bg = WHITE) {
  ctx.doc.addPage();
  ctx.page += 1;
  fillPage(ctx.doc, bg);
}

// ————— COVER
function renderCover(ctx: Ctx) {
  const { doc, logo } = ctx;

  // Full black background — no white edges
  fillPage(doc, INK);

  // Top band: black → gold gradient (edge-to-edge)
  gradientBar(doc, 0, 0, W, 46, [INK, GOLD_DEEP, GOLD]);
  // Solid black mid section
  doc.setFillColor(...hex(INK));
  doc.rect(0, 46, W, H - 46 - 46, "F");
  // Bottom band: gold → black gradient (mirror of top)
  gradientBar(doc, 0, H - 46, W, 46, [GOLD, GOLD_DEEP, INK]);

  // Thin gold hairlines separating bands
  doc.setFillColor(...hex(GOLD_LIGHT));
  doc.rect(0, 46, W, 0.3, "F");
  doc.rect(0, H - 46 - 0.3, W, 0.3, "F");

  // Corner ticks (subtle, on black)
  doc.setDrawColor(...hex(GOLD));
  doc.setLineWidth(0.4);
  doc.line(M, 54, M + 10, 54);
  doc.line(M, 54, M, 64);
  doc.line(W - M, 54, W - M - 10, 54);
  doc.line(W - M, 54, W - M, 64);
  doc.line(M, H - 54, M + 10, H - 54);
  doc.line(M, H - 54, M, H - 64);
  doc.line(W - M, H - 54, W - M - 10, H - 54);
  doc.line(W - M, H - 54, W - M, H - 64);

  // Logo top-left over the gradient
  const logoW = 46;
  const ratio = logo.height / logo.width;
  const logoH = logoW * ratio;
  doc.addImage(logo, "PNG", M, (46 - logoH) / 2, logoW, logoH);

  // Media kit label on top-right (dark ink so it's legible on gold)
  text(doc, "MEDIA KIT · 2026", W - M - 2, 27, {
    size: 8, color: INK, style: "bold", align: "right", charSpace: 1.2,
  });

  // Big headline (centered on dark)
  const titleY = 118;
  text(doc, "Editorial", W / 2, titleY, { size: 44, color: WHITE, font: "times", align: "center" });
  text(doc, "para marcas", W / 2, titleY + 18, { size: 44, color: GOLD, font: "times", style: "italic", align: "center" });
  text(doc, "con visión.", W / 2, titleY + 36, { size: 44, color: WHITE, font: "times", align: "center" });

  // Subtitle
  text(
    doc,
    "Glamour & Estilo conecta a marcas premium con la audiencia hispanohablante de moda, belleza, certámenes y lifestyle de lujo.",
    W / 2, titleY + 52,
    { size: 11, color: NEUTRAL_400, maxWidth: W - M * 2 - 20, align: "center" }
  );

  // Metric row on black
  const stats: [string, string][] = [
    ["40–50K", "Visitas / mes"],
    ["25–30K", "Usuarios únicos"],
    ["+23K",   "Instagram"],
    ["LATAM",  "Alcance"],
  ];
  const colW = (W - M * 2) / stats.length;
  const sy = H - 70;
  rule(doc, sy - 12, "#3a2f16", M, W - M, 0.3);
  stats.forEach(([v, k], i) => {
    const cx = M + colW * i + colW / 2;
    text(doc, v, cx, sy, { size: 20, color: GOLD, font: "times", align: "center" });
    text(doc, k.toUpperCase(), cx, sy + 7, { size: 7, color: NEUTRAL_400, style: "bold", charSpace: 0.8, align: "center" });
  });

  // Contact line on gold gradient foot (dark ink for contrast on gold)
  text(doc, "contacto@glamouryestilo.com  ·  glamouryestilo.com  ·  @glamouryestilo.official", W / 2, H - 14, {
    size: 8, color: INK, style: "bold", align: "center", charSpace: 0.2,
  });
}

// ————— Page shell (light)
function pageHeader(ctx: Ctx, sectionNo: string, section: string) {
  fillPage(ctx.doc, WHITE);
  // Tiny gradient chip
  gradientBar(ctx.doc, M, M, 24, 1.2, [ACCENT, ACCENT_2, ACCENT_3]);
  text(ctx.doc, sectionNo, M, M + 6, { size: 7.5, color: NEUTRAL_500, style: "bold", charSpace: 1.4 });
  text(ctx.doc, section.toUpperCase(), M + 12, M + 6, { size: 7.5, color: NEUTRAL_500, style: "bold", charSpace: 1.4 });
}

function heroTitle(ctx: Ctx, title: string, italic: string, y: number) {
  text(ctx.doc, title, M, y, { size: 34, color: INK, font: "times" });
  text(ctx.doc, italic, M, y + 12, { size: 34, color: ACCENT, font: "times", style: "italic" });
}

// ————— About
function renderAbout(ctx: Ctx) {
  newPage(ctx);
  pageHeader(ctx, "01", "Quiénes somos");
  heroTitle(ctx, "Una voz cultural", "para el mundo hispanohablante.", 55);

  let y = 92;
  y = text(
    ctx.doc,
    "Glamour & Estilo es una publicación digital dedicada a moda, belleza, celebridades y lifestyle de lujo. Cubrimos las tendencias, los rostros y los eventos que definen la conversación cultural en Latinoamérica.",
    M, y, { size: 11, color: NEUTRAL_500, maxWidth: W - M * 2 }
  );

  y += 8;
  eyebrow(ctx.doc, "Pilares editoriales", y);
  y += 8;

  const pillars: [string, string][] = [
    ["Moda", "Colecciones, pasarelas y street style."],
    ["Belleza", "Tendencias, skincare y cuidado personal."],
    ["Certámenes", "Miss Universe, Grand, Earth, Mundo."],
    ["Glamour", "Alfombras rojas y vida social de la élite."],
    ["Turismo", "Destinos, hoteles y experiencias de lujo."],
    ["Gastronomía", "Restaurantes, chefs y cultura culinaria."],
    ["Personalidades", "Perfiles y entrevistas editoriales."],
    ["Talento", "Directorio profesional de imagen."],
  ];
  const cellW = (W - M * 2) / 2;
  const cellH = 22;
  pillars.forEach(([k, v], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = M + col * cellW;
    const yy = y + row * cellH;
    // Divider grid
    ctx.doc.setDrawColor(...hex(NEUTRAL_200));
    ctx.doc.setLineWidth(0.1);
    ctx.doc.line(x, yy, x + cellW, yy);
    text(ctx.doc, String(i + 1).padStart(2, "0"), x, yy + 6, { size: 7, color: NEUTRAL_400, style: "bold" });
    text(ctx.doc, k, x, yy + 13, { size: 14, color: INK, font: "times" });
    text(ctx.doc, v, x, yy + 18, { size: 9, color: NEUTRAL_500, maxWidth: cellW - 6 });
  });
  // Closing rule for the grid
  ctx.doc.setDrawColor(...hex(NEUTRAL_200));
  ctx.doc.setLineWidth(0.1);
  ctx.doc.line(M, y + Math.ceil(pillars.length / 2) * cellH, W - M, y + Math.ceil(pillars.length / 2) * cellH);

  drawFooter(ctx);
}

// ————— Pageants
function renderPageants(ctx: Ctx) {
  newPage(ctx);
  pageHeader(ctx, "02", "Especial editorial");
  heroTitle(ctx, "Certámenes", "de belleza.", 55);

  let y = 92;
  y = text(
    ctx.doc,
    "Cobertura especializada en certámenes internacionales — el diferenciador editorial más fuerte de Glamour & Estilo. Preliminares, gala final, entrevistas y análisis de favoritas.",
    M, y, { size: 11, color: NEUTRAL_500, maxWidth: W - M * 2 }
  );

  y += 8;
  const list = ["Miss Universe", "Miss Grand International", "Miss Earth", "Miss Mundo", "Miss International", "Miss Supranational"];
  const colW = (W - M * 2 - 6) / 2;
  const rowH = 16;
  list.forEach((name, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = M + col * (colW + 6);
    const yy = y + row * (rowH + 4);
    // Card
    ctx.doc.setDrawColor(...hex(NEUTRAL_200));
    ctx.doc.setLineWidth(0.2);
    ctx.doc.roundedRect(x, yy, colW, rowH, 2, 2, "S");
    text(ctx.doc, String(i + 1).padStart(2, "0"), x + 5, yy + 10, { size: 8, color: NEUTRAL_400, font: "times", style: "italic" });
    text(ctx.doc, name, x + 16, yy + 10, { size: 12, color: INK, font: "times" });
  });

  y += Math.ceil(list.length / 2) * (rowH + 4) + 8;
  // Callout
  ctx.doc.setFillColor(...hex(NEUTRAL_50));
  ctx.doc.roundedRect(M, y, W - M * 2, 26, 3, 3, "F");
  gradientBar(ctx.doc, M, y, 1.5, 26, [ACCENT, ACCENT_2]);
  text(
    ctx.doc,
    "Ideal para marcas de belleza, joyería, moda de gala, turismo internacional y organizaciones oficiales que buscan audiencia calificada.",
    M + 8, y + 10, { size: 10, color: NEAR_BLACK, maxWidth: W - M * 2 - 12 }
  );

  drawFooter(ctx);
}

// ————— Talent
function renderTalent(ctx: Ctx) {
  newPage(ctx);
  pageHeader(ctx, "03", "Directorio");
  heroTitle(ctx, "Talento.", "Red curada.", 55);

  let y = 92;
  y = text(
    ctx.doc,
    "Modelos, reinas de belleza, conductoras, influencers y personalidades que se suman a Glamour & Estilo para acceder a vinculación con marcas, campañas y producciones editoriales.",
    M, y, { size: 11, color: NEUTRAL_500, maxWidth: W - M * 2 }
  );

  y += 10;
  const rows: [string, string][] = [
    ["Modelos profesionales", "Editorial · Comercial · Pasarela"],
    ["Reinas de belleza", "Nacionales e internacionales"],
    ["Conductoras y presentadoras", "TV · Digital · Eventos"],
    ["Influencers y creadoras", "Moda · Belleza · Lifestyle"],
    ["Personalidades públicas", "Cultura · Entretenimiento · Sociales"],
  ];
  ctx.doc.setDrawColor(...hex(NEUTRAL_200));
  ctx.doc.setLineWidth(0.15);
  ctx.doc.roundedRect(M, y, W - M * 2, rows.length * 14 + 4, 3, 3, "S");
  rows.forEach(([a, b], i) => {
    const yy = y + 10 + i * 14;
    text(ctx.doc, a, M + 6, yy, { size: 12, color: INK, font: "times" });
    text(ctx.doc, b, W - M - 6, yy, { size: 9, color: NEUTRAL_500, align: "right" });
    if (i < rows.length - 1) rule(ctx.doc, yy + 4, NEUTRAL_200, M + 6, W - M - 6, 0.1);
  });

  drawFooter(ctx);
}

// ————— Audience
function renderAudience(ctx: Ctx) {
  newPage(ctx);
  pageHeader(ctx, "04", "Audiencia");
  heroTitle(ctx, "Alcance", "y comunidad.", 55);

  let y = 92;
  y = text(
    ctx.doc,
    "Audiencia editorial cualificada con fuerte presencia en Estados Unidos, México y el resto de Latinoamérica.",
    M, y, { size: 11, color: NEUTRAL_500, maxWidth: W - M * 2 }
  );
  y += 10;

  const stats: [string, string, string][] = [
    ["40–50K",  "Visitas mensuales",  "sesiones únicas"],
    ["25–30K",  "Usuarios únicos",    "por mes"],
    ["+23K",    "Instagram",          "@glamouryestilo.official"],
    ["LATAM",   "Alcance geográfico", "EE.UU · México · Latam"],
  ];
  const colW = (W - M * 2 - 6) / 2;
  const cardH = 44;
  const accents = [ACCENT, ACCENT_2, ACCENT_3, EMERALD];
  stats.forEach(([v, k, s], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = M + col * (colW + 6);
    const yy = y + row * (cardH + 6);
    ctx.doc.setDrawColor(...hex(NEUTRAL_200));
    ctx.doc.setLineWidth(0.2);
    ctx.doc.roundedRect(x, yy, colW, cardH, 3, 3, "S");
    // Top accent gradient bar
    gradientBar(ctx.doc, x, yy, colW, 1.6, [accents[i % accents.length], accents[(i + 1) % accents.length]]);
    text(ctx.doc, k.toUpperCase(), x + 6, yy + 10, { size: 7.5, color: NEUTRAL_500, style: "bold", charSpace: 1.2 });
    // Fit big number
    let fs = 28;
    ctx.doc.setFont("times", "normal");
    ctx.doc.setFontSize(fs);
    while (ctx.doc.getTextWidth(v) > colW - 12 && fs > 14) {
      fs -= 1; ctx.doc.setFontSize(fs);
    }
    text(ctx.doc, v, x + 6, yy + 28, { size: fs, color: INK, font: "times" });
    text(ctx.doc, s, x + 6, yy + 38, { size: 8, color: NEUTRAL_500 });
  });

  drawFooter(ctx);
}

// ————— Pricing table (single page per group)
function renderPricingTable(
  ctx: Ctx,
  no: string,
  eyebrowText: string,
  title: string,
  titleItalic: string,
  intro: string,
  head: string[],
  body: string[][]
) {
  newPage(ctx);
  pageHeader(ctx, no, eyebrowText);
  heroTitle(ctx, title, titleItalic, 55);

  let y = 92;
  if (intro) {
    y = text(ctx.doc, intro, M, y, { size: 11, color: NEUTRAL_500, maxWidth: W - M * 2 });
    y += 4;
  }

  autoTable(ctx.doc, {
    startY: y,
    head: [head],
    body,
    theme: "plain",
    margin: { left: M, right: M },
    styles: {
      font: "helvetica", fontSize: 10,
      textColor: hex(NEAR_BLACK),
      cellPadding: { top: 5, right: 5, bottom: 5, left: 5 },
      lineColor: hex(NEUTRAL_200), lineWidth: 0.1,
    },
    headStyles: {
      font: "helvetica", fontStyle: "bold", fontSize: 8,
      textColor: hex(NEUTRAL_500), fillColor: hex(NEUTRAL_50),
      cellPadding: { top: 4, right: 5, bottom: 4, left: 5 },
      halign: "left",
    },
    columnStyles: {
      [head.length - 1]: { halign: "right", font: "times", fontSize: 12, textColor: hex(INK) },
    },
    alternateRowStyles: { fillColor: hex(WHITE) },
    bodyStyles: { fillColor: hex(WHITE) },
    rowPageBreak: "avoid",
  });

  drawFooter(ctx);
}

// ————— Packages
function renderPackages(ctx: Ctx) {
  newPage(ctx);
  pageHeader(ctx, "09", "Paquetes combinados");
  heroTitle(ctx, "Diseñados", "para campañas integrales.", 55);

  let y = 92;
  y = text(
    ctx.doc,
    "Combinaciones de formatos pensadas para lanzamientos, presencia recurrente y alianzas anuales.",
    M, y, { size: 11, color: NEUTRAL_500, maxWidth: W - M * 2 }
  );
  y += 8;

  const packs = [
    {
      name: "LANZAMIENTO", price: "$775 – $1,395",
      features: ["1 Publirreportaje", "1 mes de banner", "1 post + 3 stories IG", "Mención newsletter"],
    },
    {
      name: "TRIMESTRAL", price: "$1,860 – $3,100", highlight: true,
      features: ["3 notas editoriales", "Banner sección permanente", "2 publicaciones IG/mes", "Menciones newsletter"],
    },
    {
      name: "ANUAL", price: "$6,975 – $12,400",
      features: ["Cobertura recurrente", "Especial Certámenes", "Campaña IG integral", "Reporte de resultados"],
    },
  ];

  const colW = (W - M * 2 - 8) / 3;
  const cardH = 108;
  packs.forEach((p, i) => {
    const x = M + i * (colW + 4);
    if (p.highlight) {
      ctx.doc.setFillColor(...hex(INK));
      ctx.doc.roundedRect(x, y, colW, cardH, 4, 4, "F");
    } else {
      ctx.doc.setDrawColor(...hex(NEUTRAL_200));
      ctx.doc.setLineWidth(0.2);
      ctx.doc.roundedRect(x, y, colW, cardH, 4, 4, "S");
    }
    if (p.highlight) gradientBar(ctx.doc, x, y, colW, 1.8, [ACCENT, ACCENT_2, ACCENT_3]);

    const fg = p.highlight ? WHITE : INK;
    const mut = p.highlight ? NEUTRAL_400 : NEUTRAL_500;
    text(ctx.doc, p.name, x + 7, y + 12, { size: 7.5, color: mut, style: "bold", charSpace: 1.4 });
    text(ctx.doc, p.price, x + 7, y + 28, { size: 18, color: fg, font: "times" });
    rule(ctx.doc, y + 34, p.highlight ? "#262626" : NEUTRAL_200, x + 7, x + colW - 7, 0.15);
    p.features.forEach((f, j) => {
      const fy = y + 44 + j * 10;
      // check dot
      ctx.doc.setFillColor(...hex(EMERALD));
      ctx.doc.circle(x + 9, fy - 1.5, 0.9, "F");
      text(ctx.doc, f, x + 13, fy, { size: 9, color: fg, maxWidth: colW - 20 });
    });
  });

  y += cardH + 12;

  // CTA a la medida
  ctx.doc.setFillColor(...hex(NEUTRAL_50));
  ctx.doc.roundedRect(M, y, W - M * 2, 34, 4, 4, "F");
  gradientBar(ctx.doc, M, y, 2, 34, [ACCENT, ACCENT_2]);
  text(ctx.doc, "A LA MEDIDA", M + 8, y + 10, { size: 7.5, color: NEUTRAL_500, style: "bold", charSpace: 1.4 });
  text(ctx.doc,
    "¿Buscas algo distinto? Diseñamos paquetes para campañas especiales, certámenes o alianzas.",
    M + 8, y + 18, { size: 11, color: INK, font: "times", maxWidth: W - M * 2 - 60 });
  text(ctx.doc, "contacto@glamouryestilo.com", W - M - 8, y + 22, { size: 10, color: ACCENT, style: "bold", align: "right" });

  text(ctx.doc, "Tarifas actualizadas — vigentes desde 2026.", W / 2, y + 46, {
    size: 8, color: NEUTRAL_400, align: "center", charSpace: 0.4,
  });

  drawFooter(ctx);
}

// ————— Contact
function renderContact(ctx: Ctx) {
  ctx.doc.addPage();
  ctx.page += 1;
  const { doc, logo } = ctx;

  // Full black background — edge to edge
  fillPage(doc, INK);

  // Top gradient band (mirrors cover)
  gradientBar(doc, 0, 0, W, 46, [INK, GOLD_DEEP, GOLD]);
  // Bottom gradient band
  gradientBar(doc, 0, H - 46, W, 46, [GOLD, GOLD_DEEP, INK]);
  // Hairlines
  doc.setFillColor(...hex(GOLD_LIGHT));
  doc.rect(0, 46, W, 0.3, "F");
  doc.rect(0, H - 46 - 0.3, W, 0.3, "F");

  // Corner ticks
  doc.setDrawColor(...hex(GOLD));
  doc.setLineWidth(0.4);
  doc.line(M, 54, M + 10, 54);
  doc.line(M, 54, M, 64);
  doc.line(W - M, 54, W - M - 10, 54);
  doc.line(W - M, 54, W - M, 64);
  doc.line(M, H - 54, M + 10, H - 54);
  doc.line(M, H - 54, M, H - 64);
  doc.line(W - M, H - 54, W - M - 10, H - 54);
  doc.line(W - M, H - 54, W - M, H - 64);

  // Logo top-left over gradient
  const logoW = 46;
  const ratio = logo.height / logo.width;
  const logoH = logoW * ratio;
  doc.addImage(logo, "PNG", M, (46 - logoH) / 2, logoW, logoH);

  // Eyebrow top-right (dark ink on gold)
  text(doc, "CONTACTO · 2026", W - M - 2, 27, {
    size: 8, color: INK, style: "bold", align: "right", charSpace: 1.2,
  });

  // Headline centered on black mid section
  const titleY = 92;
  text(doc, "Trabajemos", W / 2, titleY, { size: 44, color: WHITE, font: "times", align: "center" });
  text(doc, "juntos.", W / 2, titleY + 18, { size: 44, color: GOLD, font: "times", style: "italic", align: "center" });

  text(
    doc,
    "Cuéntanos qué necesitas. Enviamos propuestas a la medida en menos de 48 horas.",
    W / 2, titleY + 34,
    { size: 11, color: NEUTRAL_400, maxWidth: W - M * 2 - 20, align: "center" }
  );

  // Contact cards (centered, narrower)
  const items: [string, string][] = [
    ["EMAIL", "contacto@glamouryestilo.com"],
    ["SITIO WEB", "glamouryestilo.com"],
    ["INSTAGRAM", "@glamouryestilo.official"],
  ];
  const cardW = W - M * 2 - 30;
  const cardX = (W - cardW) / 2;
  const cardH = 22;
  const startY = 158;
  items.forEach(([k, v], i) => {
    const y = startY + i * (cardH + 6);
    doc.setDrawColor(...hex("#3a2f16"));
    doc.setLineWidth(0.3);
    doc.roundedRect(cardX, y, cardW, cardH, 3, 3, "S");
    // Gold accent bar
    gradientBar(doc, cardX, y, 1.6, cardH, [GOLD, GOLD_LIGHT]);
    text(doc, k, cardX + 8, y + 9, { size: 7.5, color: GOLD_LIGHT, style: "bold", charSpace: 1.4 });
    text(doc, v, cardX + 8, y + 17, { size: 13, color: WHITE, font: "times" });
  });

  // Footer note over gold bottom band (dark ink for contrast)
  text(doc, "Precios sujetos a cambio · IVA no incluido · Tipo de cambio referencial",
    W / 2, H - 14, { size: 8, color: INK, style: "bold", align: "center", charSpace: 0.2 });
}

// ————— Main
export async function generateMediaKitPdf() {
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const logo = await loadImage(logoAsset.url);
  const ctx: Ctx = { doc, logo, page: 1 };

  renderCover(ctx);
  renderAbout(ctx);
  renderPageants(ctx);
  renderTalent(ctx);
  renderAudience(ctx);

  renderPricingTable(
    ctx, "05", "Tarifario · A", "Contenido", "patrocinado.",
    "Producción editorial con etiqueta transparente de patrocinio.",
    ["Producto", "Incluye", "Tarifa (USD)"],
    [
      ["Nota / reseña publicada", "Redacción + publicación", "$155 – $310"],
      ["Publirreportaje", "Editorial + difusión en redes", "$390 – $775"],
      ["Cobertura editorial de evento", "Certamen · Fashion week · Lanzamiento", "$465 – $930"],
      ["Entrevista / perfil", "Producción, edición y publicación", "$390 – $700"],
    ]
  );

  renderPricingTable(
    ctx, "06", "Tarifario · B", "Publicidad", "display.",
    "Banners visibles en las principales secciones del sitio.",
    ["Formato", "Ubicación", "Tarifa (USD)"],
    [
      ["Banner Home", "Página principal", "$465 – $930 /mes"],
      ["Banner de sección", "Moda, Belleza, Certámenes, etc.", "$235 – $465 /mes"],
      ["Banner en artículo", "Dentro de nota", "$155 – $310 /mes"],
    ]
  );

  renderPricingTable(
    ctx, "07", "Tarifario · C", "Instagram", "+ Newsletter.",
    "Difusión en @glamouryestilo.official y newsletter editorial.",
    ["Producto", "Detalle", "Tarifa (USD)"],
    [
      ["Post en feed", "Contenido curado", "$125 – $390"],
      ["Reel patrocinado", "Producción + edición", "$185 – $545"],
      ["Paquete de 3 stories", "Con enlace / mención", "$95 – $235"],
      ["Mención en newsletter", "Audiencia editorial", "$155 – $310"],
    ]
  );

  renderPricingTable(
    ctx, "08", "Tarifario · D", "Directorio", "de Talento.",
    "Planes dirigidos al talento profesional del directorio.",
    ["Plan", "Incluye", "Tarifa (USD/mes)"],
    [
      ["Perfil Básico", "Visibilidad estándar en directorio", "Gratuito"],
      ["Perfil Destacado", "Prioridad + insignia Destacado", "$15 – $30"],
      ["Perfil Premium", "Book profesional + redes + castings", "$40 – $80"],
    ]
  );

  renderPackages(ctx);
  renderContact(ctx);

  doc.save("Glamour-y-Estilo-Media-Kit-2026.pdf");
}
