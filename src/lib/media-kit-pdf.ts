import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import logoAsset from "@/assets/logo-glamour-estilo.png.asset.json";

// Paleta editorial (coincide con la web)
const INK = "#0A0A0A";
const GOLD = "#C9A659";
const GOLD_DEEP = "#9a7e44";
const IVORY = "#FAF8F6";
const MUTED = "#8a8580";

// A4 in mm
const W = 210;
const H = 297;
const M = 15; // margen

async function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

function hex(c: string): [number, number, number] {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

interface Ctx {
  doc: jsPDF;
  logo: HTMLImageElement;
  page: number;
  pages: number;
}

function paintBackground(doc: jsPDF) {
  const [r, g, b] = hex(INK);
  doc.setFillColor(r, g, b);
  doc.rect(0, 0, W, H, "F");
}

function drawGoldRule(doc: jsPDF, y: number, xStart = M, xEnd = W - M) {
  const [r, g, b] = hex(GOLD);
  doc.setDrawColor(r, g, b);
  doc.setLineWidth(0.3);
  doc.line(xStart, y, xEnd, y);
}

function drawEyebrow(doc: jsPDF, text: string, y: number) {
  const [r, g, b] = hex(GOLD);
  doc.setTextColor(r, g, b);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text(text.toUpperCase(), M, y, { charSpace: 1.2 });
  drawGoldRule(doc, y + 2, M, M + 40);
}

function drawSectionTitle(doc: jsPDF, title: string, y: number) {
  const [r, g, b] = hex(IVORY);
  doc.setTextColor(r, g, b);
  doc.setFont("times", "normal");
  doc.setFontSize(28);
  doc.text(title, M, y);
}

function drawBody(doc: jsPDF, text: string, y: number, opts?: { maxWidth?: number; size?: number; color?: string }) {
  const [r, g, b] = hex(opts?.color ?? IVORY);
  doc.setTextColor(r, g, b);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(opts?.size ?? 11);
  const maxW = opts?.maxWidth ?? W - M * 2;
  const lines = doc.splitTextToSize(text, maxW);
  doc.text(lines, M, y);
  return y + lines.length * (opts?.size ? opts.size * 0.45 : 5);
}

function drawFooter(ctx: Ctx) {
  const { doc, logo, page, pages } = ctx;
  // Marca de agua logo (baja opacidad simulada con posición pequeña sobre negro)
  const logoW = 22;
  const ratio = logo.height / logo.width;
  const logoH = logoW * ratio;
  try {
    (doc as any).saveGraphicsState?.();
    (doc as any).setGState?.(new (doc as any).GState({ opacity: 0.35 }));
    doc.addImage(logo, "PNG", (W - logoW) / 2, H - M - logoH + 2, logoW, logoH);
    (doc as any).restoreGraphicsState?.();
  } catch {
    doc.addImage(logo, "PNG", (W - logoW) / 2, H - M - logoH + 2, logoW, logoH);
  }

  const [r, g, b] = hex(GOLD_DEEP);
  doc.setTextColor(r, g, b);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.text("glamouryestilo.com", M, H - M / 2);
  doc.text(`${String(page).padStart(2, "0")} / ${String(pages).padStart(2, "0")}`, W - M, H - M / 2, { align: "right" });
}

function newPage(ctx: Ctx) {
  ctx.doc.addPage();
  ctx.page += 1;
  paintBackground(ctx.doc);
}

// ————— Ornamento dorado (línea · rombo · línea)
function drawOrnament(doc: jsPDF, cx: number, y: number, halfWidth = 30) {
  const [gr, gg, gb] = hex(GOLD);
  doc.setDrawColor(gr, gg, gb);
  doc.setFillColor(gr, gg, gb);
  doc.setLineWidth(0.3);
  doc.line(cx - halfWidth, y, cx - 4, y);
  doc.line(cx + 4, y, cx + halfWidth, y);
  // Rombo
  doc.triangle(cx, y - 1.6, cx - 1.6, y, cx + 1.6, y, "F");
  doc.triangle(cx, y + 1.6, cx - 1.6, y, cx + 1.6, y, "F");
}

// ————— Esquinas decorativas en la caja indicada
function drawCorners(doc: jsPDF, x: number, y: number, w: number, h: number, len = 4) {
  const [gr, gg, gb] = hex(GOLD);
  doc.setDrawColor(gr, gg, gb);
  doc.setLineWidth(0.4);
  // TL
  doc.line(x, y, x + len, y);
  doc.line(x, y, x, y + len);
  // TR
  doc.line(x + w - len, y, x + w, y);
  doc.line(x + w, y, x + w, y + len);
  // BL
  doc.line(x, y + h - len, x, y + h);
  doc.line(x, y + h, x + len, y + h);
  // BR
  doc.line(x + w - len, y + h, x + w, y + h);
  doc.line(x + w, y + h - len, x + w, y + h);
}

// ————— Portada
function renderCover(ctx: Ctx) {
  const { doc, logo } = ctx;
  paintBackground(doc);

  const [gr, gg, gb] = hex(GOLD);
  const [ir, ig, ib] = hex(IVORY);

  // Doble marco dorado (exterior fino + interior)
  doc.setDrawColor(gr, gg, gb);
  doc.setLineWidth(0.5);
  doc.rect(M - 4, M - 4, W - (M - 4) * 2, H - (M - 4) * 2);
  doc.setLineWidth(0.15);
  doc.rect(M - 1, M - 1, W - (M - 1) * 2, H - (M - 1) * 2);

  // Esquinas ornamentales en las 4 esquinas exteriores
  drawCorners(doc, M - 4, M - 4, W - (M - 4) * 2, H - (M - 4) * 2, 6);

  // Eyebrow superior
  doc.setTextColor(gr, gg, gb);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text("EDICIÓN 2026", W / 2, 40, { align: "center", charSpace: 3.2 });
  drawOrnament(doc, W / 2, 45, 22);

  // Logo centrado (más grande)
  const logoW = 125;
  const ratio = logo.height / logo.width;
  const logoH = logoW * ratio;
  const logoY = 65;
  doc.addImage(logo, "PNG", (W - logoW) / 2, logoY, logoW, logoH);

  // Ornamento
  const dividerY = logoY + logoH + 20;
  drawOrnament(doc, W / 2, dividerY, 45);

  // Título Media Kit — dos líneas
  doc.setTextColor(ir, ig, ib);
  doc.setFont("times", "normal");
  doc.setFontSize(48);
  doc.text("MEDIA KIT", W / 2, dividerY + 22, { align: "center", charSpace: 4 });

  doc.setTextColor(gr, gg, gb);
  doc.setFont("times", "italic");
  doc.setFontSize(28);
  doc.text("Volumen 2026", W / 2, dividerY + 38, { align: "center" });

  // Tagline
  drawOrnament(doc, W / 2, dividerY + 52, 32);
  doc.setTextColor(ir, ig, ib);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.text("MODA  ·  BELLEZA  ·  CERTÁMENES", W / 2, dividerY + 58, {
    align: "center",
    charSpace: 1.2,
  });
  doc.text("PERSONALIDADES  ·  LIFESTYLE", W / 2, dividerY + 64, {
    align: "center",
    charSpace: 1.2,
  });

  // Contacto pie con marco
  const footY = H - 55;
  drawOrnament(doc, W / 2, footY, 40);
  doc.setTextColor(gr, gg, gb);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.text("CONTACTO COMERCIAL", W / 2, footY + 10, { align: "center", charSpace: 1.6 });

  doc.setTextColor(ir, ig, ib);
  doc.setFont("times", "italic");
  doc.setFontSize(12);
  doc.text("contacto@glamouryestilo.com", W / 2, footY + 20, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text("glamouryestilo.com  ·  @glamouryestilo.official", W / 2, footY + 27, { align: "center" });
}

// ————— Página de contenido base
function contentPageHeader(ctx: Ctx, eyebrow: string, title: string) {
  paintBackground(ctx.doc);

  // Marco interior sutil
  const [gr, gg, gb] = hex(GOLD);
  ctx.doc.setDrawColor(gr, gg, gb);
  ctx.doc.setLineWidth(0.1);
  ctx.doc.rect(M - 2, M - 2, W - (M - 2) * 2, H - (M - 2) * 2);

  // Sección número (folio decorativo)
  ctx.doc.setTextColor(...hex(GOLD_DEEP));
  ctx.doc.setFont("times", "italic");
  ctx.doc.setFontSize(9);
  ctx.doc.text(`No. ${String(ctx.page - 1).padStart(2, "0")}`, W - M, M + 6, { align: "right" });

  drawEyebrow(ctx.doc, eyebrow, M + 10);
  drawSectionTitle(ctx.doc, title, M + 26);
  drawGoldRule(ctx.doc, M + 32, M, M + 70);
}


// ————— Quiénes somos
function renderAbout(ctx: Ctx) {
  newPage(ctx);
  contentPageHeader(ctx, "Quiénes somos", "Revista digital premium");

  let y = M + 42;
  y = drawBody(
    ctx.doc,
    "Glamour & Estilo es una publicación editorial en español dedicada a moda, belleza, celebridades y lifestyle de lujo. Cubrimos las tendencias, los rostros y los eventos que definen la conversación cultural en Latinoamérica y el mundo hispanohablante.",
    y,
    { maxWidth: W - M * 2, size: 12 }
  );

  y += 8;
  drawEyebrow(ctx.doc, "Siete pilares editoriales", y);
  y += 10;

  const pillars = [
    ["MODA", "Colecciones, pasarelas y street style de las semanas de la moda."],
    ["BELLEZA", "Tendencias, skincare, makeup y cultura del cuidado personal."],
    ["CERTÁMENES", "Cobertura especializada de Miss Universe, Miss Grand, Miss Earth y Miss Mundo."],
    ["GLAMOUR", "Alfombras rojas, eventos y la vida social de la élite."],
    ["TURISMO", "Destinos, hoteles y experiencias de lujo."],
    ["GASTRONOMÍA", "Restaurantes, chefs y cultura culinaria de autor."],
    ["PERSONALIDADES", "Perfiles, entrevistas y portadas editoriales."],
    ["TALENTO", "Directorio profesional de modelos, reinas e influencers."],
  ];

  const [gr, gg, gb] = hex(GOLD);
  const [ir, ig, ib] = hex(IVORY);
  for (const [k, v] of pillars) {
    ctx.doc.setTextColor(gr, gg, gb);
    ctx.doc.setFont("times", "normal");
    ctx.doc.setFontSize(10.5);
    ctx.doc.text(k, M, y, { charSpace: 0.6 });
    ctx.doc.setTextColor(ir, ig, ib);
    ctx.doc.setFont("helvetica", "normal");
    ctx.doc.setFontSize(10);
    ctx.doc.text(v, M + 62, y);
    y += 8;
  }

  y += 4;
  drawGoldRule(ctx.doc, y);
  y += 8;
  drawBody(
    ctx.doc,
    "Autoridad editorial en cobertura de certámenes internacionales de belleza — un diferenciador que ninguna otra revista lifestyle en español ofrece con nuestra profundidad.",
    y,
    { maxWidth: W - M * 2, size: 11, color: GOLD }
  );

  drawFooter(ctx);
}

// ————— Especial Certámenes
function renderPageants(ctx: Ctx) {
  newPage(ctx);
  contentPageHeader(ctx, "Especial", "Certámenes de belleza");

  let y = M + 45;
  y = drawBody(
    ctx.doc,
    "Nuestra cobertura especializada en certámenes internacionales es el diferenciador editorial más fuerte de Glamour & Estilo. Seguimos la ruta completa: preliminares, gala final, entrevistas, análisis de favoritas y perfiles de reinas nacionales rumbo a los grandes escenarios.",
    y,
    { size: 12 }
  );

  y += 10;
  drawEyebrow(ctx.doc, "Cobertura permanente", y);
  y += 10;
  const c = [
    "MISS UNIVERSE",
    "MISS GRAND INTERNATIONAL",
    "MISS EARTH",
    "MISS MUNDO",
    "MISS INTERNATIONAL",
    "MISS SUPRANATIONAL",
  ];
  const [gr, gg, gb] = hex(GOLD);
  const [ir, ig, ib] = hex(IVORY);
  for (const line of c) {
    ctx.doc.setDrawColor(gr, gg, gb);
    ctx.doc.setLineWidth(0.3);
    ctx.doc.line(M, y - 3, M + 4, y - 3);
    ctx.doc.setTextColor(ir, ig, ib);
    ctx.doc.setFont("helvetica", "normal");
    ctx.doc.setFontSize(11);
    ctx.doc.text(line, M + 8, y);
    y += 8;
  }

  y += 8;
  drawGoldRule(ctx.doc, y);
  y += 10;
  drawBody(
    ctx.doc,
    "Ideal para marcas de belleza, joyería, moda de gala, turismo internacional y organizaciones oficiales de certámenes que buscan audiencia calificada y contexto editorial serio.",
    y,
    { size: 11, color: GOLD }
  );

  drawFooter(ctx);
}

// ————— Directorio de Talento
function renderTalent(ctx: Ctx) {
  newPage(ctx);
  contentPageHeader(ctx, "Directorio", "De talento");

  let y = M + 45;
  y = drawBody(
    ctx.doc,
    "Talento es nuestra red curada de modelos, reinas de belleza, conductoras, influencers y personalidades que se suman a Glamour & Estilo para acceder a vinculación con marcas, campañas y producciones editoriales. Una vitrina permanente donde agencias y marcas identifican los rostros que necesitan.",
    y,
    { size: 12 }
  );

  y += 8;
  drawEyebrow(ctx.doc, "Perfiles disponibles", y);
  y += 10;
  const rows = [
    ["Modelos profesionales", "Editorial, comercial, pasarela"],
    ["Reinas de belleza", "Nacionales e internacionales"],
    ["Conductoras y presentadoras", "TV, digital, eventos"],
    ["Influencers y creadoras", "Moda, belleza, lifestyle"],
    ["Personalidades públicas", "Cultura, entretenimiento, sociales"],
  ];
  const [gr, gg, gb] = hex(GOLD);
  const [ir, ig, ib] = hex(IVORY);
  for (const [a, b] of rows) {
    ctx.doc.setTextColor(gr, gg, gb);
    ctx.doc.setFont("times", "normal");
    ctx.doc.setFontSize(11);
    ctx.doc.text(a, M, y);
    ctx.doc.setTextColor(ir, ig, ib);
    ctx.doc.setFont("helvetica", "normal");
    ctx.doc.setFontSize(10);
    ctx.doc.text(b, M + 70, y);
    y += 8;
  }

  drawFooter(ctx);
}

// ————— Audiencia
function renderAudience(ctx: Ctx) {
  newPage(ctx);
  contentPageHeader(ctx, "Audiencia", "Alcance y comunidad");

  let y = M + 45;

  const stats = [
    ["Visitas mensuales", "40.000 – 50.000"],
    ["Usuarios únicos", "25.000 – 30.000"],
    ["Seguidores Instagram", "+23K"],
    ["Países principales", "EE.UU, México y LATAM"],
  ];

  const colW = (W - M * 2 - 10) / 2;
  const rowH = 26;
  const [gr, gg, gb] = hex(GOLD);
  const [ir, ig, ib] = hex(IVORY);
  stats.forEach(([label, value], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = M + col * (colW + 10);
    const yy = y + row * (rowH + 6);
    ctx.doc.setDrawColor(gr, gg, gb);
    ctx.doc.setLineWidth(0.3);
    ctx.doc.rect(x, yy, colW, rowH);
    ctx.doc.setTextColor(gr, gg, gb);
    ctx.doc.setFont("helvetica", "bold");
    ctx.doc.setFontSize(8);
    ctx.doc.text(label.toUpperCase(), x + 4, yy + 7, { charSpace: 1 });
    ctx.doc.setTextColor(ir, ig, ib);
    ctx.doc.setFont("times", "normal");
    const maxTextW = colW - 8;
    let fs = 22;
    ctx.doc.setFontSize(fs);
    while (ctx.doc.getTextWidth(value) > maxTextW && fs > 11) {
      fs -= 1;
      ctx.doc.setFontSize(fs);
    }
    ctx.doc.text(value, x + 4, yy + 20);
  });

  drawFooter(ctx);
}

// ————— Tabla genérica de tarifario
function renderPricingTable(
  ctx: Ctx,
  eyebrow: string,
  title: string,
  intro: string,
  head: string[],
  body: string[][]
) {
  newPage(ctx);
  contentPageHeader(ctx, eyebrow, title);

  let y = M + 45;
  if (intro) {
    y = drawBody(ctx.doc, intro, y, { size: 11 });
    y += 4;
  }

  autoTable(ctx.doc, {
    startY: y,
    head: [head],
    body,
    theme: "plain",
    margin: { left: M, right: M },
    styles: {
      font: "helvetica",
      fontSize: 10,
      textColor: hex(IVORY),
      cellPadding: 3.2,
      lineColor: hex(GOLD_DEEP),
      lineWidth: 0.1,
    },
    headStyles: {
      font: "helvetica",
      fontStyle: "bold",
      fontSize: 9,
      textColor: hex(INK),
      fillColor: hex(GOLD),
      cellPadding: 3.5,
      halign: "left",
    },
    bodyStyles: {
      fillColor: [18, 18, 18],
    },
    alternateRowStyles: { fillColor: [10, 10, 10] },
    columnStyles: {
      [head.length - 1]: { halign: "right", textColor: hex(GOLD), fontStyle: "bold" },
    },
    rowPageBreak: "avoid",
    pageBreak: "avoid",
  });

  drawFooter(ctx);
}

// ————— Casos + CTA a medida
function renderCasesAndCTA(ctx: Ctx) {
  newPage(ctx);
  contentPageHeader(ctx, "Alianzas", "Casos de éxito");

  let y = M + 45;
  drawBody(
    ctx.doc,
    "Marcas que han confiado en Glamour & Estilo —",
    y,
    { size: 11, color: GOLD }
  );
  y += 10;
  drawBody(
    ctx.doc,
    "[Sección editable — se completa conforme se cierren campañas y alianzas comerciales]",
    y,
    { size: 9, color: MUTED }
  );

  y += 30;
  drawGoldRule(ctx.doc, y);
  y += 12;

  ctx.doc.setTextColor(...hex(GOLD));
  ctx.doc.setFont("times", "italic");
  ctx.doc.setFontSize(18);
  const q = ctx.doc.splitTextToSize(
    "¿Buscas algo distinto? Diseñamos paquetes a la medida para campañas especiales, certámenes, activaciones con talento o alianzas anuales.",
    W - M * 2
  );
  ctx.doc.text(q, M, y);
  y += q.length * 8 + 6;

  ctx.doc.setTextColor(...hex(IVORY));
  ctx.doc.setFont("helvetica", "normal");
  ctx.doc.setFontSize(10);
  ctx.doc.text("Cotiza tu caso con nuestro equipo comercial.", M, y);

  drawFooter(ctx);
}

// ————— Contacto
function renderContact(ctx: Ctx) {
  newPage(ctx);
  contentPageHeader(ctx, "Contacto", "Trabajemos juntos");

  let y = M + 55;
  const [gr, gg, gb] = hex(GOLD);
  const [ir, ig, ib] = hex(IVORY);

  const items = [
    ["EMAIL", "contacto@glamouryestilo.com"],
    ["SITIO WEB", "glamouryestilo.com"],
    ["INSTAGRAM", "@glamouryestilo.official"],
  ];
  for (const [k, v] of items) {
    ctx.doc.setTextColor(gr, gg, gb);
    ctx.doc.setFont("helvetica", "bold");
    ctx.doc.setFontSize(9);
    ctx.doc.text(k, M, y, { charSpace: 1.4 });
    ctx.doc.setTextColor(ir, ig, ib);
    ctx.doc.setFont("times", "normal");
    ctx.doc.setFontSize(16);
    ctx.doc.text(v, M, y + 8);
    drawGoldRule(ctx.doc, y + 13);
    y += 24;
  }

  y += 10;
  ctx.doc.setTextColor(...hex(MUTED));
  ctx.doc.setFont("helvetica", "italic");
  ctx.doc.setFontSize(8);
  const note = ctx.doc.splitTextToSize(
    "Precios sujetos a cambio sin previo aviso. IVA no incluido. Tipo de cambio referencial. Cotización personalizada disponible a solicitud.",
    W - M * 2
  );
  ctx.doc.text(note, M, y);

  drawFooter(ctx);
}

export async function generateMediaKitPdf() {
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const logo = await loadImage(logoAsset.url);

  const ctx: Ctx = { doc, logo, page: 1, pages: 0 };

  // Portada
  renderCover(ctx);

  // Contenido
  renderAbout(ctx);
  renderPageants(ctx);
  renderTalent(ctx);
  renderAudience(ctx);

  renderPricingTable(
    ctx,
    "Tarifario · A",
    "Contenido patrocinado",
    "Producción editorial con etiqueta transparente de patrocinio.",
    ["Producto", "Incluye", "Tarifa (USD)"],
    [
      ["Nota / reseña publicada", "Redacción + publicación", "$100 – $200"],
      ["Publirreportaje", "Editorial + etiqueta + difusión en redes", "$250 – $500"],
      ["Cobertura editorial de evento", "Certamen, fashion week, lanzamiento", "$300 – $600"],
      ["Entrevista / perfil", "Producción, edición y publicación", "$250 – $450"],
    ]
  );

  renderPricingTable(
    ctx,
    "Tarifario · B",
    "Publicidad display",
    "Banners visibles en las principales secciones del sitio.",
    ["Formato", "Ubicación", "Tarifa (USD)"],
    [
      ["Banner Home", "Página principal", "$300 – $600 /mes"],
      ["Banner de sección", "Moda, Belleza, Certámenes, etc.", "$150 – $300 /mes"],
      ["Banner en artículo", "Dentro de nota", "$100 – $200 /mes"],
    ]
  );

  renderPricingTable(
    ctx,
    "Tarifario · C",
    "Instagram",
    "Difusión en @glamouryestilo y newsletter editorial.",
    ["Producto", "Tarifa (USD)"],
    [
      ["Post en feed", "$80 – $250"],
      ["Reel patrocinado", "$120 – $350"],
      ["Paquete de 3 stories", "$60 – $150"],
      ["Mención en newsletter", "$100 – $200"],
    ]
  );

  renderPricingTable(
    ctx,
    "Tarifario · D",
    "Directorio de Talento",
    "Planes dirigidos al talento profesional que forma parte del directorio.",
    ["Plan", "Incluye", "Tarifa (USD/mes)"],
    [
      ["Perfil Básico", "Visibilidad estándar en directorio", "Gratuito"],
      ["Perfil Destacado", "Prioridad + insignia Destacado", "$15 – $30"],
      ["Perfil Premium", "Book profesional + redes + castings", "$40 – $80"],
    ]
  );

  renderPricingTable(
    ctx,
    "Tarifario · E",
    "Paquetes combo",
    "Combinaciones diseñadas para campañas integrales.",
    ["Paquete", "Incluye", "Tarifa (USD)"],
    [
      ["Lanzamiento de producto", "Publirreportaje + banner 1 mes + 1 IG + 3 stories", "$500 – $900"],
      ["Presencia Trimestral", "3 notas + banner sección + 2 IG/mes + newsletter", "$1,200 – $2,000"],
      ["Alianza Anual", "Cobertura recurrente + Especial Certámenes + campaña IG", "$4,500 – $8,000"],
      ["A la medida", "Combinación personalizada según objetivos", "Cotización"],
    ]
  );

  renderCasesAndCTA(ctx);
  renderContact(ctx);

  // Rellenar total de páginas en todos los footers ya dibujados: re-render números.
  const total = (doc as any).internal.getNumberOfPages();
  for (let p = 2; p <= total; p++) {
    doc.setPage(p);
    // Repintar solo la esquina del número (sobre negro)
    const [ir, ig, ib] = hex(INK);
    doc.setFillColor(ir, ig, ib);
    doc.rect(W - M - 30, H - M / 2 - 6, 30, 10, "F");
    const [gr, gg, gb] = hex(GOLD_DEEP);
    doc.setTextColor(gr, gg, gb);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.text(`${String(p).padStart(2, "0")} / ${String(total).padStart(2, "0")}`, W - M, H - M / 2, {
      align: "right",
    });
  }

  doc.save("Glamour-y-Estilo-Media-Kit-2026.pdf");
}
