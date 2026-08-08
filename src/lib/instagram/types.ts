/**
 * Sistema editorial de Instagram — Glamour & Estilo.
 * Identidad constante + composición variable.
 * Formato único: 1080 × 1350 (4:5).
 */

export const POST_W = 1080;
export const POST_H = 1350;

export const SLOTS = ["07:00", "12:00", "16:00", "20:00"] as const;
export type Slot = (typeof SLOTS)[number];

export const SLOT_LABELS: Record<Slot, string> = {
  "07:00": "07:00 AM",
  "12:00": "12:00 PM",
  "16:00": "04:00 PM",
  "20:00": "08:00 PM",
};

/** Ciudad de México no observa horario de verano desde 2022: offset fijo. */
export const MX_OFFSET = "-06:00";
export const MX_TZ_LABEL = "Hora de Ciudad de México";

export const STATUSES = [
  "generado",
  "revision",
  "aprobado",
  "programado",
  "publicado",
  "fallido",
] as const;
export type PostStatus = (typeof STATUSES)[number];

export const STATUS_LABELS: Record<PostStatus, string> = {
  generado: "Generado",
  revision: "En revisión",
  aprobado: "Aprobado",
  programado: "Programado",
  publicado: "Publicado",
  fallido: "Fallido",
};

export const LAYOUTS = [
  { id: "A_HERO_INFERIOR", label: "A — Hero inferior" },
  { id: "B_HERO_LATERAL", label: "B — Hero lateral" },
  { id: "C_NEGATIVE_SPACE", label: "C — Espacio negativo" },
  { id: "D_EDITORIAL_CENTER", label: "D — Editorial center" },
  { id: "E_MAGAZINE_COVER", label: "E — Portada de revista" },
  { id: "F_MINIMAL", label: "F — Minimal" },
  { id: "G_TYPOGRAPHIC", label: "G — Tipográfico" },
  { id: "H_SUBJECT_TEXT", label: "H — Sujeto + texto" },
] as const;
export type LayoutId = (typeof LAYOUTS)[number]["id"];

export const TEXT_ZONES = [
  "top-left",
  "top-center",
  "top-right",
  "center-left",
  "center",
  "center-right",
  "bottom-left",
  "bottom-center",
  "bottom-right",
] as const;
export type TextZone = (typeof TEXT_ZONES)[number];

export const LINE_SIZES = ["xs", "sm", "md", "lg", "xl", "xxl"] as const;
export type LineSize = (typeof LINE_SIZES)[number];

export const LINE_STYLES = ["serif", "italic", "caps", "sans", "sans-caps"] as const;
export type LineStyle = (typeof LINE_STYLES)[number];

export const INK_COLORS = ["white", "cream", "ivory", "gold", "ink"] as const;
export type InkColor = (typeof INK_COLORS)[number];

export const COLOR_HEX: Record<InkColor, string> = {
  white: "#ffffff",
  cream: "#f6efe3",
  ivory: "#efe7d9",
  gold: "#c8a45c",
  ink: "#12100e",
};

export const CATEGORY_LABELS = [
  "CELEBRIDADES",
  "MODA",
  "BELLEZA",
  "EVENTOS",
  "CULTURA",
  "GASTRONOMÍA",
  "ESTILO DE VIDA",
  "ENTRETENIMIENTO",
  "SOCIEDAD",
  "VIAJES",
  "TENDENCIAS",
] as const;

/** Un token de la paleta ("gold") o un hex libre ("#ff3366"). */
export type ColorValue = InkColor | string;

/** Convierte un ColorValue en hex utilizable; cae al fallback si es inválido. */
export function resolveColor(color: ColorValue | undefined, fallback: string): string {
  if (!color) return fallback;
  if (color in COLOR_HEX) return COLOR_HEX[color as InkColor];
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(color) ? color : fallback;
}

export interface TextLine {
  text: string;
  size: LineSize;
  style: LineStyle;
  color?: ColorValue;
}

export interface DesignSpec {
  layout: LayoutId;
  kicker?: string;
  kickerColor?: ColorValue;
  lines: TextLine[];
  subhead?: string;
  subheadColor?: ColorValue;
  categoryLabel?: string;
  categoryColor?: ColorValue;
  textZone: TextZone;
  align: "left" | "center" | "right";
  accent: ColorValue;
  overlay:
    | "none"
    | "subtle-bottom"
    | "subtle-top"
    | "subtle-left"
    | "subtle-right"
    | "subtle-vignette";
  branding: {
    position:
      | "top-left"
      | "top-center"
      | "top-right"
      | "bottom-left"
      | "bottom-center"
      | "bottom-right";
    showTagline: boolean;
  };
  crop: {
    focusX: number;
    focusY: number;
    zoom: number;
    /**
     * Sujeto detectado en la fotografía (cajas normalizadas 0-1). Cuando
     * existe, el render recalcula el encuadre centrado en rostro y torso,
     * con aire, y valida que ningún rostro quede cortado.
     */
    subject?: {
      box: { x: number; y: number; w: number; h: number };
      faces?: { x: number; y: number; w: number; h: number }[];
    };
  };
  image: { brightness: number; contrast: number; saturation: number };
}

export interface ArtDirection {
  subject: string;
  composition: string;
  negativeSpace: string;
  focalPoint: string;
  lighting: string;
  colors: string;
  orientation: string;
  textZoneRationale: string;
  cropNotes: string;
  category: string;
  evaluation: string[];
}

export interface InstagramPostRow {
  id: string;
  article_id: string | null;
  article_slug: string | null;
  source_title: string;
  image_url: string;
  art_direction: ArtDirection;
  design: DesignSpec;
  caption: string;
  hashtags: string[];
  status: PostStatus;
  scheduled_date: string | null;
  slot: Slot | null;
  scheduled_at: string | null;
  rendered_image_url: string | null;
  instagram_media_id: string | null;
  error_message: string | null
  created_at: string;
  updated_at: string;
}

export const DEFAULT_DESIGN: DesignSpec = {
  layout: "A_HERO_INFERIOR",
  kicker: "",
  lines: [],
  subhead: "",
  categoryLabel: "",
  textZone: "bottom-left",
  align: "left",
  accent: "gold",
  overlay: "subtle-bottom",
  branding: { position: "top-right", showTagline: true },
  crop: { focusX: 50, focusY: 40, zoom: 1 },
  image: { brightness: 1, contrast: 1, saturation: 1 },
};

/** Fecha "YYYY-MM-DD" de hoy en Ciudad de México. */
export function mxToday(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Mexico_City",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m ?? 1) - 1, d ?? 1));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

/** Instante absoluto de un slot editorial (hora de Ciudad de México, offset fijo). */
export function slotInstant(date: string, slot: Slot): string {
  return new Date(`${date}T${slot}:00${MX_OFFSET}`).toISOString();
}

export function formatMxDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Intl.DateTimeFormat("es-MX", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, (m ?? 1) - 1, d ?? 1)));
}
