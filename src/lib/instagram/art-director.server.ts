/**
 * Director de arte editorial: analiza VISUALMENTE la fotografía de la noticia
 * y decide composición, layout, jerarquía tipográfica, color y crop.
 * No usa plantillas fijas: identidad constante + composición variable.
 */
import {
  CATEGORY_LABELS,
  DEFAULT_DESIGN,
  INK_COLORS,
  LAYOUTS,
  LINE_SIZES,
  LINE_STYLES,
  TEXT_ZONES,
  type ArtDirection,
  type DesignSpec,
  type InkColor,
  type LayoutId,
  type LineSize,
  type LineStyle,
  type TextZone,
} from "./types";

export type RegenMode = "full" | "headline" | "composition";

const MODEL = "google/gemini-3.6-flash";
const GATEWAY = "https://ai.gateway.lovable.dev/v1/chat/completions";

const BRIEF = `Eres director de arte, diseñador editorial, editor de revista de moda, copywriter y director de fotografía de GLAMOUR & ESTILO (glamouryestilo.com), revista digital LATAM de celebridades, moda y belleza. Diseñas un post de Instagram 1080x1350 (4:5 vertical).

FOTOGRAFÍA INTOCABLE: usa la imagen exactamente como fue publicada. No la modifiques, reemplaces ni regeneres. Conserva al 100% el sujeto, la composición, el encuadre, los colores, la iluminación y el fondo. Solo puedes adaptar el lienzo a 4:5 cuando sea necesario (crop mínimo). Los valores de image.brightness, image.contrast e image.saturation deben ser 1 siempre.

RESULTADO ESPERADO: debe parecer la PORTADA de un reportaje de revista de lujo, jamás un flyer publicitario. La fotografía siempre es la protagonista; la tipografía es un elemento gráfico que la acompaña y vive únicamente en el espacio negativo real de la imagen.

REGLA MAESTRA: la FOTOGRAFÍA es primero. Prioridad: 1) fotografía 2) composición 3) titular. Si la foto es poderosa, REDUCE el texto. Nunca sacrifiques la foto por más información. SIN LOGOTIPO y SIN etiqueta de categoría en el lienzo: "categoryLabel" siempre "". Entre más limpio de texto, mejor.

PROCESO OBLIGATORIO: analiza primero la fotografía (sujeto, rostros, cuerpos, miradas, ropa, objetos, producto, arquitectura, fondo, zonas claras/oscuras, espacio negativo, líneas, profundidad, iluminación, colores, orientación) y SOLO DESPUÉS elige layout, tipografía y texto. Jamás elijas el layout antes de mirar la foto.

NO OBSTRUIR: nunca coloques texto sobre ojos, rostros, cabezas, manos importantes, prendas clave, producto principal ni logotipos. Si el sujeto está a la derecha, texto a la izquierda; si está a la izquierda, texto a la derecha; usa el espacio negativo real de ESTA fotografía. No es una regla mecánica: decide mirando la imagen.

PROHIBIDO usar siempre la misma composición. La identidad es constante, la composición varía en cada post.

TEXTO: extremadamente reducido y con SOLO DOS NIVELES. Nivel 1: titular corto (1 a 3 palabras grandes, repartidas en máximo 3 líneas cortas). Nivel 2: un subtítulo brevísimo de UNA sola línea (máx. 6 palabras) en "subhead". NUNCA uses un tercer nivel: deja "kicker" siempre vacío ("") y "categoryLabel" siempre vacío. Nada de párrafos ni listas. Si puede decirse en 3 palabras en vez de 8, usa 3. NO copies el título SEO de la web: reescríbelo como titular de revista.
Ejemplo: "Karime Morquecho celebra la tercera edición de Mujer Imán con invitados especiales" -> líneas "Mujer Imán" (xxl, italic), subhead "TERCERA EDICIÓN".
Ejemplo: "Guatemala Fashion Week presenta una nueva edición enfocada en las raíces culturales" -> líneas "GUATEMALA" / "FASHION WEEK" (xl, caps) + subhead "ORIGEN 2026".

ZONAS DE SEGURIDAD: el lienzo tiene un margen intocable de al menos 9% en los cuatro bordes; ningún texto entra ahí. TODO el bloque de texto (titular + subtítulo) debe caer en UNA sola zona continua (banda superior, banda inferior o un tercio lateral), nunca repartido en dos zonas. El bloque completo no debe ocupar más del 20-25% del área de la imagen.

COLLAGE O SPLIT: si la fotografía es un collage o está dividida en dos imágenes, el texto vive completo en UNA sola de las dos zonas y jamás cruza la línea divisoria.

CROP SIN CORTAR: el recorte a 4:5 no puede cortar rostros, manos, cabezas ni objetos clave.

TIPOGRAFÍA: composición editorial con jerarquías claras (palabras grandes y palabras pequeñas) que COMBINA serif y sans serif elegantes. La palabra o nombre protagonista va en serif de alto contraste (estética Didot/Bodoni/Playfair) en tamaño xl/xxl; los antetítulos, categorías, complementos y remates van en sans serif elegante con tracking amplio usando los estilos "sans" o "sans-caps" en tamaños xs/sm/md. Debe existir contraste fuerte de escala en cada post. Usa cursiva de forma selectiva (nombres, conceptos, palabras emocionales, cierre), nunca en todo. Nunca uses solo sans ni solo serif: siempre convive al menos una línea de cada familia.

COLOR: paleta afín a la fotografía, siempre dentro de negro, gris, blanco, crema, marfil, dorado y neutros. Dorado discreto, nunca metálico artificial. Foto oscura -> texto blanco/crema/dorado. Foto clara -> texto negro/gris oscuro/dorado. Prioriza legibilidad + elegancia.

OVERLAY: por defecto "none". Solo usa un overlay sutil si la legibilidad realmente lo exige. Nunca cajas, tarjetas ni rectángulos.

BRANDING: ninguno. No describas ni asumas logotipo, tagline ni sello en la imagen.

CROP: adapta la foto a 4:5 protegiendo el sujeto. focusX/focusY (0-100) es el punto que debe permanecer visible (normalmente el rostro o el sujeto). zoom entre 1 y 1.25, sin zoom excesivo. No cortes cabezas, rostros ni el producto.

AUTOEVALUACIÓN antes de responder: ¿la foto domina? ¿el texto es mínimo? ¿evita rostros y elementos importantes? ¿parece editorial? ¿hay contraste de escala? ¿hay espacio negativo? ¿categoryLabel está vacío? ¿parece revista de moda premium y no un flyer, banner o plantilla Canva? Corrige antes de responder.`;

const SCHEMA = `Responde ÚNICAMENTE con un objeto JSON válido (sin markdown, sin explicación) con esta forma exacta:
{
  "artDirection": {
    "subject": string, "composition": string, "negativeSpace": string, "focalPoint": string,
    "lighting": string, "colors": string, "orientation": string,
    "textZoneRationale": string, "cropNotes": string,
    "category": one of [${CATEGORY_LABELS.join(", ")}],
    "evaluation": string[]
  },
  "design": {
    "layout": one of [${LAYOUTS.map((l) => l.id).join(", ")}],
    "kicker": string (opcional, muy corto o ""),
    "lines": [{ "text": string, "size": one of [${LINE_SIZES.join(", ")}], "style": one of [${LINE_STYLES.join(", ")}], "color": one of [${INK_COLORS.join(", ")}] }],
    "subhead": string (opcional, muy corto o ""),
    "categoryLabel": string (opcional),
    "textZone": SIEMPRE una zona inferior: "bottom-left" | "bottom-center" | "bottom-right" (obligatorio, el texto nunca va arriba ni al centro para no tapar rostros),
    "align": "left" | "center" | "right",
    "accent": one of [${INK_COLORS.join(", ")}],
    "overlay": "none" | "subtle-bottom" | "subtle-top" | "subtle-left" | "subtle-right" | "subtle-vignette",
    "branding": { "position": "top-left"|"top-center"|"top-right"|"bottom-left"|"bottom-center"|"bottom-right", "showTagline": boolean },
    "crop": { "focusX": number, "focusY": number, "zoom": number },
    "image": { "brightness": number, "contrast": number, "saturation": number }
  },
  "caption": string,
  "hashtags": string[]
}
CAPTION: en español, elegante, informativo (2 a 4 frases), aporta contexto que NO está en la imagen e invita a leer la noticia en glamouryestilo.com. El caption nunca repite literalmente el diseño.
HASHTAGS: de 6 a 12, relevantes y específicos (marca, categoría, evento, persona, país, ciudad, tendencia). Sin genéricos irrelevantes. Cada uno empieza con #.`;

export interface ArtDirectorResult {
  artDirection: ArtDirection;
  design: DesignSpec;
  caption: string;
  hashtags: string[];
}

function pick<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

function num(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function str(value: unknown, max = 200): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function sanitizeDesign(raw: unknown, base: DesignSpec): DesignSpec {
  const d = (raw ?? {}) as Record<string, unknown>;
  const rawLines = Array.isArray(d.lines) ? d.lines : [];
  const lines = rawLines
    // Solo dos niveles: el titular no puede pasar de 3 líneas.
    .slice(0, 3)
    .map((l) => {
      const line = (l ?? {}) as Record<string, unknown>;
      return {
        text: str(line.text, 60),
        size: pick<LineSize>(line.size, LINE_SIZES, "lg"),
        style: pick<LineStyle>(line.style, LINE_STYLES, "serif"),
        color: pick<InkColor>(line.color, INK_COLORS, "white"),
      };
    })
    .filter((l) => l.text.length > 0);

  const crop = (d.crop ?? {}) as Record<string, unknown>;

  return {
    layout: pick<LayoutId>(
      d.layout,
      LAYOUTS.map((l) => l.id),
      base.layout,
    ),
    // Jerarquía de dos niveles: sin kicker (tercer nivel) ni etiqueta de categoría.
    kicker: "",
    lines: lines.length ? lines : base.lines,
    subhead: str(d.subhead, 60),
    categoryLabel: "",
    // Regla fija de marca: el texto SIEMPRE va en la franja inferior para no
    // tapar rostros. Solo se respeta la alineación horizontal sugerida.
    textZone: (() => {
      const z = pick<TextZone>(d.textZone, TEXT_ZONES, base.textZone);
      const h = z.split("-")[1] ?? (z === "center" ? "center" : "left");
      return `bottom-${h}` as TextZone;
    })(),
    align: pick(d.align, ["left", "center", "right"] as const, base.align),
    accent: pick<InkColor>(d.accent, INK_COLORS, "gold"),
    overlay: pick(
      d.overlay,
      [
        "none",
        "subtle-bottom",
        "subtle-top",
        "subtle-left",
        "subtle-right",
        "subtle-vignette",
      ] as const,
      "none",
    ),
    branding: { position: base.branding.position, showTagline: false },
    crop: {
      focusX: num(crop.focusX, 0, 100, base.crop.focusX),
      focusY: num(crop.focusY, 0, 100, base.crop.focusY),
      zoom: num(crop.zoom, 1, 1.25, 1),
    },
    // La fotografía se conserva tal como fue publicada: sin ajustes de color,
    // luz ni saturación. Solo se adapta el lienzo a 4:5.
    image: { brightness: 1, contrast: 1, saturation: 1 },
  };
}

function sanitizeArtDirection(raw: unknown): ArtDirection {
  const a = (raw ?? {}) as Record<string, unknown>;
  const evaluation = Array.isArray(a.evaluation)
    ? a.evaluation.map((e) => str(e, 220)).filter(Boolean).slice(0, 14)
    : [];
  return {
    subject: str(a.subject, 400),
    composition: str(a.composition, 400),
    negativeSpace: str(a.negativeSpace, 400),
    focalPoint: str(a.focalPoint, 300),
    lighting: str(a.lighting, 300),
    colors: str(a.colors, 300),
    orientation: str(a.orientation, 160),
    textZoneRationale: str(a.textZoneRationale, 400),
    cropNotes: str(a.cropNotes, 300),
    category: str(a.category, 40).toUpperCase() || "TENDENCIAS",
    evaluation,
  };
}

function extractJson(text: string): unknown {
  // El modelo a veces envuelve el JSON en ``` o lo acompaña de prosa (títulos
  // con "#", hashtags sueltos). Se extrae el primer objeto balanceado.
  const raw = text.replace(/```(?:json)?/gi, "").trim();
  const attempt = (s: string): unknown | null => {
    try {
      return JSON.parse(s);
    } catch {
      return null;
    }
  };
  const direct = attempt(raw);
  if (direct) return direct;

  for (let i = raw.indexOf("{"); i >= 0; i = raw.indexOf("{", i + 1)) {
    let depth = 0;
    let inStr = false;
    let esc = false;
    for (let j = i; j < raw.length; j++) {
      const ch = raw[j]!;
      if (inStr) {
        if (esc) esc = false;
        else if (ch === "\\") esc = true;
        else if (ch === '"') inStr = false;
        continue;
      }
      if (ch === '"') inStr = true;
      else if (ch === "{") depth++;
      else if (ch === "}") {
        depth--;
        if (depth === 0) {
          const parsed = attempt(raw.slice(i, j + 1));
          if (parsed && typeof parsed === "object") return parsed;
          break;
        }
      }
    }
  }
  throw new Error("El director de arte no devolvió un JSON válido.");
}

export async function directArt(input: {
  imageUrl: string;
  title: string;
  excerpt: string;
  bodyPlain: string;
  categorySlug: string;
  mode: RegenMode;
  current?: DesignSpec | null;
  recentHeadlines?: string[];
  userNotes?: string;
}): Promise<ArtDirectorResult> {
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) throw new Error("Falta LOVABLE_API_KEY.");

  const modeInstruction =
    input.mode === "headline"
      ? `MODO: REGENERAR SOLO TITULAR. Conserva exactamente el layout, textZone, align, overlay, branding, crop e image del diseño actual. Cambia únicamente kicker, lines y subhead por una versión editorial distinta y mejor.\nDISEÑO ACTUAL: ${JSON.stringify(input.current ?? {})}`
      : input.mode === "composition"
        ? `MODO: REGENERAR SOLO COMPOSICIÓN. Conserva exactamente kicker, lines, subhead y categoryLabel del diseño actual. Cambia layout, textZone, align, accent, overlay, branding, crop e image para una composición distinta y mejor adaptada a esta fotografía.\nDISEÑO ACTUAL: ${JSON.stringify(input.current ?? {})}`
        : "MODO: DISEÑO COMPLETO desde cero.";

  const avoid = input.recentHeadlines?.length
    ? `\nEvita repetir la composición y el ritmo tipográfico de estos posts recientes: ${input.recentHeadlines.slice(0, 8).join(" | ")}`
    : "";

  const notes = input.userNotes?.trim()
    ? `\nINDICACIONES DEL EDITOR (respétalas): ${input.userNotes.trim().slice(0, 600)}`
    : "";

  const res = await fetch(GATEWAY, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: `${BRIEF}\n\n${SCHEMA}` },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `${modeInstruction}${avoid}${notes}\n\nNOTICIA\nTítulo web: ${input.title}\nBajada: ${input.excerpt}\nCategoría del sitio: ${input.categorySlug}\nCuerpo (extracto): ${input.bodyPlain.slice(0, 1800)}\n\nAnaliza la fotografía adjunta y diseña el post.`,
            },
            { type: "image_url", image_url: { url: input.imageUrl } },
          ],
        },
      ],
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Director de arte falló [${res.status}]: ${body.slice(0, 400)}`);
  }

  const json = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = json.choices?.[0]?.message?.content ?? "";
  const parsed = extractJson(content) as Record<string, unknown>;

  const base = input.current ?? DEFAULT_DESIGN;
  const design = sanitizeDesign(parsed.design, base);

  const merged: DesignSpec =
    input.mode === "headline"
      ? { ...base, kicker: design.kicker, lines: design.lines, subhead: design.subhead }
      : input.mode === "composition"
        ? {
            ...design,
            kicker: base.kicker,
            lines: base.lines,
            subhead: base.subhead,
            categoryLabel: base.categoryLabel,
          }
        : design;

  const hashtags = Array.isArray(parsed.hashtags)
    ? parsed.hashtags
        .map((h) => str(h, 40))
        .filter(Boolean)
        .map((h) => (h.startsWith("#") ? h : `#${h}`))
        .slice(0, 12)
    : [];

  return {
    artDirection: sanitizeArtDirection(parsed.artDirection),
    design: merged,
    caption: str(parsed.caption, 2000),
    hashtags,
  };
}
