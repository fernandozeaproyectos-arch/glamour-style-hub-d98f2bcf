/**
 * Análisis visual de las candidatas y elección de la mejor fotografía.
 *
 * Reglas (en este orden):
 *  1. La persona debe estar COMPLETA y bien encuadrada en la foto original.
 *     Se descartan fotos donde la composición ya corta cabeza, rostro o manos.
 *  2. Si la nota es de dos personas, se prefiere UNA sola foto donde ambas
 *     aparezcan juntas y bien compuestas antes que un split de dos fotos.
 *  3. Los collages/splits se penalizan y solo se aceptan si ningún rostro
 *     queda cortado por la línea divisoria.
 *  4. Si ninguna candidata cumple, se usa la foto individual mejor compuesta
 *     (nunca se fuerza un collage con mala composición).
 */
import { computeSubjectCrop, facesAreSafe, type Box, type CropSpec } from "./subject-crop";
import type { PhotoCandidate } from "./image-candidates.server";

const MODEL = "google/gemini-3.6-flash";
const GATEWAY = "https://ai.gateway.lovable.dev/v1/chat/completions";

interface Analysis {
  index: number;
  peopleCount: number;
  isCollage: boolean;
  /** Un rostro cae sobre la línea divisoria del collage. */
  faceOnSeam: boolean;
  /** La foto original ya corta cabeza, rostro, cuello o manos. */
  croppedInSource: boolean;
  subjectBox: Box;
  faces: Box[];
  /** 0-100: calidad de composición del sujeto. */
  score: number;
  notes: string;
}

const PROMPT = `Eres director de fotografía. Analiza CADA imagen adjunta (en el orden en que llegan, empezando en 0) y evalúa exclusivamente el encuadre de las personas.

Para cada imagen determina:
- peopleCount: cuántas personas relevantes aparecen.
- isCollage: true si la imagen es un collage/split de dos o más fotografías distintas (hay una línea divisoria visible).
- faceOnSeam: true si algún rostro toca o cruza la línea divisoria del collage.
- croppedInSource: true si la composición original ya corta de forma incómoda la cabeza, el rostro, el cuello o las manos de alguien.
- subjectBox: caja normalizada (0-1) que envuelve al sujeto principal (o a las dos personas si aparecen juntas), incluyendo cabeza y torso.
- faces: cajas normalizadas (0-1) de cada rostro visible.
- score 0-100: 90-100 sujeto completo, grande, protagónico y con aire; 60-80 aceptable; 0-40 sujeto cortado, apretado, diminuto o compitiendo con el fondo.
- notes: una frase breve en español.

Responde SOLO con JSON: {"analyses":[{"index":0,"peopleCount":1,"isCollage":false,"faceOnSeam":false,"croppedInSource":false,"subjectBox":{"x":0,"y":0,"w":1,"h":1},"faces":[{"x":0,"y":0,"w":0.1,"h":0.1}],"score":80,"notes":"..."}],"expectedPeople":1}
"expectedPeople" es el número de protagonistas que sugiere el titular (1 o 2).`;

const n = (v: unknown, fb = 0) => {
  const x = typeof v === "number" ? v : Number(v);
  return Number.isFinite(x) ? x : fb;
};
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

function box(raw: unknown, fallback: Box): Box {
  const b = (raw ?? {}) as Record<string, unknown>;
  const x = clamp01(n(b.x, fallback.x));
  const y = clamp01(n(b.y, fallback.y));
  const w = clamp01(n(b.w, fallback.w));
  const h = clamp01(n(b.h, fallback.h));
  if (w <= 0.02 || h <= 0.02) return fallback;
  return { x, y, w: Math.min(w, 1 - x), h: Math.min(h, 1 - y) };
}

function extractJson(text: string): Record<string, unknown> {
  const cleaned = text.replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();
  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const s = cleaned.indexOf("{");
    const e = cleaned.lastIndexOf("}");
    if (s >= 0 && e > s) return JSON.parse(cleaned.slice(s, e + 1)) as Record<string, unknown>;
    throw new Error("El análisis visual no devolvió JSON válido.");
  }
}

export interface SelectedPhoto {
  url: string;
  crop: CropSpec;
  subject: { box: Box; faces: Box[] };
  isCollage: boolean;
  score: number;
  notes: string;
  /** Resumen para el director de arte y para auditoría. */
  rationale: string;
}

/**
 * Elige la mejor fotografía entre las candidatas y calcula el recorte
 * centrado en rostro y torso, con aire alrededor del sujeto.
 */
export async function selectBestPhoto(input: {
  candidates: PhotoCandidate[];
  title: string;
  canvasW: number;
  canvasH: number;
}): Promise<SelectedPhoto> {
  const { candidates, canvasW, canvasH } = input;
  if (!candidates.length) throw new Error("La noticia no tiene fotografías utilizables.");

  const fallback = (c: PhotoCandidate, notes: string): SelectedPhoto => {
    const subject = { box: { x: 0.1, y: 0.05, w: 0.8, h: 0.8 }, faces: [] as Box[] };
    return {
      url: c.url,
      crop: { focusX: 50, focusY: 35, zoom: 1 },
      subject,
      isCollage: false,
      score: 50,
      notes,
      rationale: notes,
    };
  };

  // Sin IA: siempre la portada de la nota, encuadre centrado en la parte superior (rostro).
  const first = fallback(candidates[0]!, "Portada de la nota (sin IA), encuadre centrado.");
  if (first) return first;
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) return fallback(candidates[0]!, "Sin análisis visual disponible.");

  let analyses: Analysis[] = [];
  let expectedPeople = 1;
  try {
    const res = await fetch(GATEWAY, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: PROMPT },
          {
            role: "user",
            content: [
              { type: "text", text: `Titular: ${input.title}\nEvalúa las ${candidates.length} imágenes adjuntas.` },
              ...candidates.map((c) => ({ type: "image_url", image_url: { url: c.url } })),
            ],
          },
        ],
      }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const parsed = extractJson(json.choices?.[0]?.message?.content ?? "");
    expectedPeople = Math.max(1, Math.min(4, n(parsed.expectedPeople, 1)));
    analyses = (Array.isArray(parsed.analyses) ? parsed.analyses : [])
      .map((raw, i) => {
        const a = (raw ?? {}) as Record<string, unknown>;
        const index = Math.min(candidates.length - 1, Math.max(0, n(a.index, i)));
        return {
          index,
          peopleCount: Math.max(0, n(a.peopleCount, 1)),
          isCollage: a.isCollage === true,
          faceOnSeam: a.faceOnSeam === true,
          croppedInSource: a.croppedInSource === true,
          subjectBox: box(a.subjectBox, { x: 0.1, y: 0.05, w: 0.8, h: 0.85 }),
          faces: (Array.isArray(a.faces) ? a.faces : [])
            .map((f) => box(f, { x: 0, y: 0, w: 0, h: 0 }))
            .filter((f) => f.w > 0.01 && f.h > 0.01)
            .slice(0, 6),
          score: Math.max(0, Math.min(100, n(a.score, 50))),
          notes: typeof a.notes === "string" ? a.notes.slice(0, 200) : "",
        } satisfies Analysis;
      })
      .filter((a) => candidates[a.index]);
  } catch {
    return fallback(candidates[0]!, "El análisis visual falló; se usa la portada original.");
  }

  if (!analyses.length) return fallback(candidates[0]!, "Sin análisis utilizable.");

  // Puntuación final: composición + preferencias editoriales.
  const ranked = analyses
    .map((a) => {
      let score = a.score;
      if (a.croppedInSource) score -= 45; // la foto original ya corta a la persona
      if (a.isCollage) score -= 25; // se prefiere una sola fotografía
      if (a.isCollage && a.faceOnSeam) score -= 60; // rostro sobre la costura: inaceptable
      if (expectedPeople >= 2 && !a.isCollage && a.peopleCount >= 2) score += 30; // pareja junta en una sola foto
      if (a.peopleCount === 0) score -= 40;
      // Sujeto protagónico: penaliza sujetos diminutos frente al fondo.
      const area = a.subjectBox.w * a.subjectBox.h;
      if (area < 0.12) score -= 25;
      else if (area < 0.25) score -= 10;
      return { a, score };
    })
    .sort((x, y) => y.score - x.score);

  let best = ranked[0]!;
  // Si la mejor sigue siendo un collage con rostro cortado, se prefiere
  // cualquier fotografía individual aceptable.
  if (best.a.isCollage && best.a.faceOnSeam) {
    const single = ranked.find((r) => !r.a.isCollage && !r.a.croppedInSource);
    if (single) best = single;
  }

  const cand = candidates[best.a.index]!;
  const subject = { box: best.a.subjectBox, faces: best.a.faces };
  let crop = computeSubjectCrop({
    imgW: cand.width,
    imgH: cand.height,
    canvasW,
    canvasH,
    subject,
  });
  // Validación: ningún rostro puede quedar cortado por el borde del lienzo.
  if (!facesAreSafe({ imgW: cand.width, imgH: cand.height, canvasW, canvasH, crop, faces: subject.faces })) {
    crop = { ...crop, zoom: 1 };
    if (!facesAreSafe({ imgW: cand.width, imgH: cand.height, canvasW, canvasH, crop, faces: subject.faces })) {
      crop = computeSubjectCrop({
        imgW: cand.width,
        imgH: cand.height,
        canvasW,
        canvasH,
        subject: { box: subject.box, faces: subject.faces },
        maxZoom: 1,
      });
    }
  }

  return {
    url: cand.url,
    crop,
    subject,
    isCollage: best.a.isCollage,
    score: Math.round(best.score),
    notes: best.a.notes,
    rationale: `Elegida ${best.a.index + 1}/${candidates.length} · ${best.a.isCollage ? "collage" : "foto única"} · ${best.a.peopleCount} persona(s) · ${best.a.notes}`,
  };
}
