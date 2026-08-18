/**
 * Detección de punto focal del sujeto (rostro/torso) para portadas.
 *
 * No usa IA: analiza la imagen en el navegador con un clasificador de tono de
 * piel muy conservador y devuelve el centro del sujeto en coordenadas
 * relativas (0–1). Sirve tanto para `object-position` en la web como para el
 * recorte del PDF, de modo que la persona destacada quede centrada en la
 * portada en vez de quedar desplazada o cortada.
 */

export type Focus = { x: number; y: number };

/** Encuadre por defecto: centro horizontal, tercio superior (retrato clásico). */
export const DEFAULT_FOCUS: Focus = { x: 0.5, y: 0.34 };

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Regla RGB + YCbCr para tono de piel (cubre pieles claras y oscuras). */
function isSkin(r: number, g: number, b: number): boolean {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max < 50 || max - min < 12) return false;
  if (!(r > 70 && g > 30 && b > 15 && r > g && r >= b)) return false;
  const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
  const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
  return cb > 77 && cb < 132 && cr > 133 && cr < 178;
}

/** Calcula el punto focal a partir de un elemento ya cargado. */
export function focusFromElement(el: HTMLImageElement | HTMLCanvasElement): Focus {
  try {
    const nw = (el as HTMLImageElement).naturalWidth || el.width;
    const nh = (el as HTMLImageElement).naturalHeight || el.height;
    if (!nw || !nh) return DEFAULT_FOCUS;

    const w = 96;
    const h = Math.max(1, Math.round((nh / nw) * w));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return DEFAULT_FOCUS;
    ctx.drawImage(el, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h);

    let sumX = 0;
    let sumY = 0;
    let count = 0;
    let topY = h;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (data[i + 3] < 200) continue;
        if (!isSkin(data[i], data[i + 1], data[i + 2])) continue;
        sumX += x;
        sumY += y;
        count++;
        if (y < topY) topY = y;
      }
    }

    // Menos de 0.6% de píxeles de piel: probablemente no hay persona reconocible.
    if (count < w * h * 0.006) return DEFAULT_FOCUS;

    const cx = sumX / count / w;
    // Sesgo hacia la parte alta del sujeto: ahí está el rostro.
    const cy = (sumY / count / h) * 0.55 + (topY / h) * 0.45;
    return { x: clamp(cx, 0.15, 0.85), y: clamp(cy, 0.08, 0.6) };
  } catch {
    return DEFAULT_FOCUS;
  }
}

/** Carga una URL (con proxy propio como respaldo) y devuelve su punto focal. */
export async function focusFromSrc(src: string): Promise<Focus> {
  if (typeof window === "undefined" || !src) return DEFAULT_FOCUS;
  const candidates = src.startsWith("data:")
    ? [src]
    : src.startsWith("http")
      ? [`/api/public/img?url=${encodeURIComponent(src)}`, src]
      : [src];

  for (const candidate of candidates) {
    try {
      const el = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        if (!candidate.startsWith("data:")) image.crossOrigin = "anonymous";
        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = candidate;
      });
      const focus = focusFromElement(el);
      if (focus !== DEFAULT_FOCUS) return focus;
    } catch {
      /* intenta el siguiente candidato */
    }
  }
  return DEFAULT_FOCUS;
}

export function focusToObjectPosition(focus: Focus): string {
  return `${(focus.x * 100).toFixed(1)}% ${(focus.y * 100).toFixed(1)}%`;
}
