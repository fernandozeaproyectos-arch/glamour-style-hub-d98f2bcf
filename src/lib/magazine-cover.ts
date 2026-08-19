// Selección automática de portada: analiza las notas de la edición y propone
// la mejor imagen de portada, el titular principal y las llamadas secundarias.

import type { MagazineArticle } from "@/lib/magazine";

export type CoverProposal = {
  hero: MagazineArticle;
  /** Entre 3 y 5 llamadas secundarias, nunca repetidas ni iguales a la principal. */
  coverlines: MagazineArticle[];
  /** Titular de portada, recortado a una longitud de director de arte. */
  headline: string;
  score: number;
};

const STRONG_WORDS = [
  "inversión", "inversion", "millones", "récord", "record", "crecimiento",
  "alianza", "expansión", "expansion", "empleo", "acuerdo", "mercado",
  "líder", "lider", "futuro", "reto", "apuesta", "estrategia",
];

/** Palabras que delatan una nota de producto/servicio, sin protagonista humano. */
const PRODUCT_WORDS = [
  "peine", "cepillo", "gloss", "glosses", "labial", "labiales", "rímel", "rimel",
  "sérum", "serum", "crema", "perfume", "fragancia", "esmalte", "manicura",
  "tendencia", "tendencias", "truco", "trucos", "tips", "rutina", "producto",
  "productos", "colección", "coleccion", "guía", "guia", "cómo", "como elegir",
  "los mejores", "las mejores", "outfits", "prendas", "zapatos", "bolsos",
];

/** Roles/títulos que casi siempre acompañan a una figura pública. */
const PERSON_ROLES = [
  "reina", "miss", "actriz", "actor", "cantante", "modelo", "conductora",
  "presentadora", "influencer", "empresaria", "princesa", "duquesa",
  "diseñadora", "diseñador", "protagonista", "estrella", "famosa", "famoso",
];

const STOPWORDS = new Set([
  "el", "la", "los", "las", "un", "una", "de", "del", "y", "e", "o", "u", "en",
  "con", "por", "para", "que", "su", "sus", "al", "a", "no", "más", "mas",
  "así", "asi", "esta", "este", "esto", "sin", "sobre", "tras", "ya", "muy",
]);

/**
 * Mide cuán protagonista es una persona reconocible en el titular.
 * Detecta secuencias de nombres propios (dos o más palabras capitalizadas
 * consecutivas) y roles públicos; penaliza notas de producto.
 */
export function personProminence(title: string): number {
  const words = title.replace(/[«»"“”]/g, " ").split(/\s+/).filter(Boolean);
  let best = 0;
  let run = 0;
  words.forEach((w, i) => {
    const bare = w.replace(/[^\p{L}]/gu, "");
    const isName =
      bare.length > 2 &&
      /^\p{Lu}/u.test(bare) &&
      !/^\p{Lu}+$/u.test(bare) &&
      !STOPWORDS.has(bare.toLowerCase()) &&
      i > 0; // la primera palabra siempre va capitalizada
    run = isName ? run + 1 : 0;
    best = Math.max(best, run);
  });

  const lower = title.toLowerCase();
  let score = 0;
  if (best >= 2) score += 26; // "Salma Hayek", "Reina Letizia"
  else if (best === 1) score += 8;
  if (PERSON_ROLES.some((r) => lower.includes(r))) score += 10;
  if (PRODUCT_WORDS.some((p) => lower.includes(p))) score -= 24;
  return score;
}

/** ¿El titular tiene una figura pública como protagonista? */
export function isPersonStory(title: string): boolean {
  return personProminence(title) >= 20;
}


/** Heurística de calidad de imagen a partir de la URL (resolución declarada). */
function imageQuality(url: string | null): number {
  if (!url) return 0;
  let q = 22;
  const wide = url.match(/[?&](w|width)=(\d{3,4})/i);
  if (wide) q += Math.min(Number(wide[2]) / 100, 18);
  if (/q=(8[0-9]|9[0-9]|100)/.test(url)) q += 6;
  if (/unsplash|pexels|cloudfront|supabase|imgix/i.test(url)) q += 6;
  if (/(thumb|small|150x|300x|-150|icon|logo)/i.test(url)) q -= 20;
  if (url.startsWith("https://")) q += 4;
  return Math.max(0, q);
}

/** Fuerza comercial y editorial del titular. */
function headlineStrength(title: string): number {
  const words = title.trim().split(/\s+/);
  let s = 0;
  if (words.length >= 5 && words.length <= 13) s += 16;
  else if (words.length <= 17) s += 9;
  const lower = title.toLowerCase();
  s += Math.min(STRONG_WORDS.filter((w) => lower.includes(w)).length * 4, 12);
  if (/\d/.test(title)) s += 4; // cifras venden en portada
  if (title.length > 95) s -= 8;
  if (/[A-ZÁÉÍÓÚÑ]{6,}/.test(title)) s -= 6;
  return Math.max(0, s);
}

function coverScore(a: MagazineArticle): number {
  const tierBonus =
    a.tier === "principal" ? 26 : a.tier === "destacada" ? 16 : a.tier === "secundaria" ? 6 : 0;
  const depth = Math.min(a.body.join(" ").length / 400, 14);
  return (
    imageQuality(a.image) +
    headlineStrength(a.title) +
    tierBonus +
    depth +
    personProminence(a.title)
  );
}

/** Recorta el titular de portada sin partir palabras ni dejar signos sueltos. */
export function coverHeadline(title: string, max = 62): string {
  const clean = title.replace(/\s*[|–-]\s*[^|–-]{0,24}$/, "").trim();
  if (clean.length <= max) return clean;
  // Preferimos la frase corta antes de los dos puntos, salvo que ahí se pierda
  // el nombre de la figura pública protagonista.
  const colon = clean.indexOf(":");
  if (colon >= 12 && colon <= max) {
    const pre = clean.slice(0, colon).trim();
    if (personProminence(pre) >= personProminence(clean) - 8) return pre;
  }
  const cut = clean.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:]$/, "")}…`;
}


/**
 * Propone la portada. `variant` permite regenerar otra propuesta
 * (0 = mejor candidata, 1 = siguiente, etc.).
 */
export function proposeCover(
  articles: MagazineArticle[],
  variant = 0,
): CoverProposal | null {
  if (!articles.length) return null;

  const ranked = [...articles]
    .map((a) => ({ a, score: coverScore(a) }))
    .sort((x, y) => y.score - x.score);

  const withImage = ranked.filter((r) => r.a.image);
  // Regla de portada: siempre una figura pública reconocible como protagonista.
  // Solo si no existe ninguna nota así se recurre al resto del material.
  const withPerson = withImage.filter((r) => isPersonStory(r.a.title));
  const pool = withPerson.length ? withPerson : withImage.length ? withImage : ranked;
  const pick = pool[variant % pool.length];


  const seen = new Set([pick.a.slug]);
  const coverlines: MagazineArticle[] = [];
  for (const r of ranked) {
    if (coverlines.length >= 4) break;
    if (seen.has(r.a.slug)) continue;
    if (coverlines.some((c) => c.category === r.a.category && coverlines.length >= 2)) continue;
    seen.add(r.a.slug);
    coverlines.push(r.a);
  }
  // Garantiza el mínimo de 3 llamadas cuando hay material suficiente.
  if (coverlines.length < 3) {
    for (const r of ranked) {
      if (coverlines.length >= 3) break;
      if (seen.has(r.a.slug)) continue;
      seen.add(r.a.slug);
      coverlines.push(r.a);
    }
  }

  return {
    hero: pick.a,
    coverlines,
    headline: coverHeadline(pick.a.title),
    score: Math.round(pick.score),
  };
}


/* ---------------- Anatomía de portada (estilo Glamour & Estilo) ----------------
 * La portada replica la estructura de la revista impresa:
 * nombre propio a dos tiempos (dorado + marfil), llamadas en versalitas
 * y una cita en cursiva. Todo se deriva del material real de la nota.
 * ------------------------------------------------------------------------- */

export type CoverSubject = {
  /** Nombre (dorado). */
  first: string;
  /** Apellido o segunda línea del nombre (marfil). */
  last: string;
  /** Llamadas cortas en versalitas, bajo el nombre. */
  sublines: string[];
  /** Cita en cursiva para la esquina inferior derecha. */
  quote: string;
};

/** Secuencia más larga de palabras capitalizadas: el nombre propio del titular. */
function nameRun(title: string): string[] {
  const words = title.replace(/[«»"“”:,;.]/g, " ").split(/\s+/).filter(Boolean);
  let best: string[] = [];
  let run: string[] = [];
  words.forEach((w) => {
    const bare = w.replace(/[^\p{L}]/gu, "");
    const isName =
      bare.length > 2 && /^\p{Lu}/u.test(bare) && !STOPWORDS.has(bare.toLowerCase());
    if (isName) {
      run.push(bare);
      if (run.length > best.length) best = [...run];
    } else run = [];
  });
  return best.slice(0, 3);
}

/** Divide un texto en líneas cortas de versalitas sin partir palabras. */
function capLines(text: string, max = 16, limit = 4): string[] {
  const words = text.replace(/\s+/g, " ").trim().split(" ");
  const out: string[] = [];
  let line = "";
  for (const w of words) {
    if (!line) line = w;
    else if (`${line} ${w}`.length <= max) line = `${line} ${w}`;
    else {
      out.push(line);
      line = w;
      if (out.length >= limit) break;
    }
  }
  if (line && out.length < limit) out.push(line);
  return out.map((l) => l.toUpperCase());
}

export function coverSubject(a: MagazineArticle, theme?: string | null): CoverSubject {
  const title = theme?.trim() || a.title;
  const run = nameRun(title);
  const first = run[0] ?? "GLAMOUR";
  const last = run.slice(1).join(" ") || "& ESTILO";

  const rest = title
    .replace(new RegExp(run.join("\\s+"), "i"), " ")
    .replace(/^[\s,:;–-]+|[\s,:;–-]+$/g, "");
  const sublines = capLines(rest.length > 6 ? rest : coverHeadline(title, 46), 16, 4);

  const body = a.body.join(" ").replace(/\s+/g, " ");
  const sentence =
    body
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .find((s) => s.length >= 30 && s.length <= 110) ?? coverHeadline(title, 88);
  const quote = sentence.replace(/^[«"“]|[»"”]$/g, "").replace(/\.$/, "");

  return { first: first.toUpperCase(), last: last.toUpperCase(), sublines, quote };
}
