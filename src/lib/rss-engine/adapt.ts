/**
 * Deterministic (no AI) adaptation of RSS items into Glamour & Estilo articles.
 * Only facts present in the feed are used; wording varies through a phrase glossary.
 */

const JUNK_LINE =
  /(lee también|lee tambien|te puede interesar|te recomendamos|no te pierdas|suscr[ií]bete|s[ií]guenos|newsletter|haz clic|da clic|click aqu[ií]|ver galer[ií]a|fotos?:|foto de portada|cr[ée]ditos?:|getty images|instagram:|the post .* appeared first|aparece primero en|apareci[óo] primero en|publicidad|derechos reservados|copyright|©|ver esta publicaci[óo]n|view this post|continuar leyendo|seguir leyendo|leer m[áa]s|read more|\[…\]|\[\.\.\.\])/i;

/** Removes links, handles, hashtags, tracking residue and boilerplate from feed text. */
export function cleanFeedText(text: string): string {
  return text
    .replace(/https?:\/\/\S+|www\.\S+/gi, " ")
    .replace(/\S+@\S+\.\S+/g, " ")
    .replace(/(^|\s)[@#][\p{L}\d_.]+/gu, " ")
    .replace(/\[[^\]]*\]|\{[^}]*\}|<[^>]*>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .replace(/[\u200B-\u200F\uFEFF\u00AD]/g, "")
    .replace(/[^\S\n]+/g, " ")
    .trim();
}

export function sentencesOf(text: string): string[] {
  const seen = new Set<string>();
  return cleanFeedText(text)
    .split(/\n+/)
    // Headings and captions (no closing punctuation) are dropped, never merged into prose.
    .map((line) => line.trim())
    .filter((line) => !JUNK_LINE.test(line) && /[.!?"”»]$/.test(line))
    .join(" ")
    .split(/(?<=[.!?])\s+(?=[¿¡"“A-ZÁÉÍÓÚÑ])/)
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter((s) => !/^[¿¡].*\?$/.test(s))
    .map((s) => s.replace(/(\p{Ll}{3,}) s(?![\p{L}])/gu, "$1s"))
    .filter((s) => s.length >= 40 && s.length <= 420 && /[.!?"”]$/.test(s) && !JUNK_LINE.test(s))
    .filter((s) => {
      const key = s.toLowerCase().slice(0, 60);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

const SPANISH = /\b(el|la|los|las|de|que|y|en|una?|por|con|para|su|se|del|al)\b/gi;
export function isSpanish(text: string): boolean {
  const words = text.split(/\s+/).length || 1;
  return (text.match(SPANISH)?.length ?? 0) / words > 0.12;
}

/** Phrase glossary: each group lists interchangeable editorial expressions. */
export const GLOSSARY: string[][] = [
  ["dio a conocer", "reveló", "compartió", "hizo público", "anunció"],
  ["además", "asimismo", "por otra parte", "a esto se suma que", "de igual forma"],
  ["sin embargo", "no obstante", "aun así", "pese a ello"],
  ["recientemente", "en los últimos días", "hace poco", "en días recientes"],
  ["aseguró", "afirmó", "sostuvo", "señaló", "expresó"],
  ["dijo", "comentó", "mencionó", "indicó"],
  ["por lo que", "de modo que", "así que", "por ello"],
  ["también", "igualmente", "del mismo modo"],
  ["mostró", "dejó ver", "lució", "presumió"],
  ["famosa", "reconocida", "célebre", "conocida"],
  ["famoso", "reconocido", "célebre", "conocido"],
  ["actualmente", "hoy en día", "en este momento"],
  ["gran", "enorme", "notable"],
];

const OPENERS = [
  "Entre las noticias del día, ",
  "Una noticia que no pasó desapercibida: ",
  "En las últimas horas se conoció que ",
  "",
  "",
];
const MIDDLES = [
  "Según la información disponible, ",
  "De acuerdo con lo publicado, ",
  "En ese contexto, ",
  "Sobre este tema, ",
  "En cuanto a los detalles, ",
  "",
];
const LATERS = [
  "Por otro lado, ",
  "A ello se añade que ",
  "Otro punto relevante es que ",
  "En la misma línea, ",
  "",
];

export function seedOf(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) h = Math.imul(h ^ input.charCodeAt(i), 16777619);
  return h >>> 0;
}
const pick = <T,>(list: T[], seed: number, salt: number) => list[(seed + salt * 2654435761) % list.length >>> 0];

const matchCase = (original: string, next: string) =>
  original[0] === original[0].toUpperCase() ? next[0].toUpperCase() + next.slice(1) : next;

/** Swaps glossary phrases deterministically; never touches names, figures or quotes. */
export function vary(sentence: string, seed: number): string {
  if (/[«"“]/.test(sentence)) return sentence;
  let out = sentence;
  GLOSSARY.forEach((group, g) => {
    for (const phrase of group) {
      const re = new RegExp(`(?<![\\p{L}])${phrase}(?![\\p{L}])`, "giu");
      if (!re.test(out)) continue;
      const choice = pick(group, seed, g + 1);
      out = out.replace(re, (m) => matchCase(m, choice));
      break;
    }
  });
  return out;
}

// Only common function words are lowercased after a lead-in; names keep their capitals.
const COMMON = /^(El|La|Los|Las|Un|Una|Unos|Unas|Este|Esta|Estos|Estas|Ese|Esa|En|Con|Según|Tras|Durante|Desde|Para|Por|Al|Del|Aunque|Además|Así|Sin|Ya|Hoy|Ahora|Ambientada|Ambientado|Dirigida|Dirigido|Lejos|Cada)\s/;
const lowerFirst = (s: string, prefix: string) =>
  prefix && COMMON.test(s) ? s[0].toLowerCase() + s.slice(1) : s;
const lead = (prefix: string, s: string) => (prefix ? prefix + lowerFirst(s, prefix) : s);

export function cleanTitle(title: string): string {
  return cleanFeedText(title).replace(/\s+[|–—-]\s+[^|–—-]{2,40}$/, "").replace(/\s+/g, " ").trim();
}

export interface Adapted {
  title: string;
  excerpt: string;
  paragraphs: string[];
}

/** Builds 3-4 paragraphs from the feed's own sentences. Returns null when facts are insufficient. */
export function adaptItem(item: { title: string; description: string; link: string }): Adapted | null {
  const title = cleanTitle(item.title);
  const sentences = sentencesOf(item.description).filter(
    (s) => s.toLowerCase() !== title.toLowerCase() && !s.toLowerCase().startsWith(title.toLowerCase().slice(0, 50)),
  );
  if (title.length < 20 || sentences.length < 3 || !isSpanish(sentences.join(" "))) return null;
  const seed = seedOf(item.link);
  const v = sentences.slice(0, 6).map((s, i) => vary(s, seed + i));
  const p1 = lead(pick(OPENERS, seed, 1), v[0]) + (v[1] && v.length > 4 ? ` ${v[1]}` : "");
  const restStart = v.length > 4 ? 2 : 1;
  const rest = v.slice(restStart);
  const half = Math.ceil(rest.length / 2);
  const p2 = lead(pick(MIDDLES, seed, 2), rest.slice(0, half).join(" "));
  const p3Text = rest.slice(half).join(" ");
  const paragraphs = [p1, p2];
  if (p3Text) paragraphs.push(lead(pick(LATERS, seed, 3), p3Text));
  if (paragraphs.join(" ").length < 400) return null;
  const excerpt = sentences[0].length > 280 ? `${sentences[0].slice(0, 277).replace(/\s\S*$/, "")}…` : sentences[0];
  return { title, excerpt, paragraphs };
}

/** Word-set similarity used to avoid publishing the same story twice. */
export function similarity(a: string, b: string): number {
  const words = (s: string) =>
    new Set(s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/[a-z0-9]{4,}/g) ?? []);
  const A = words(a), B = words(b);
  if (!A.size || !B.size) return 0;
  let common = 0;
  A.forEach((w) => B.has(w) && common++);
  return common / Math.min(A.size, B.size);
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export function toHtml(paragraphs: string[], sourceName: string, sourceUrl: string): string {
  return [
    ...paragraphs.map((p) => `<p>${esc(p)}</p>`),
    `<p><em>Fuente: <a href="${esc(sourceUrl)}" target="_blank" rel="noopener nofollow">${esc(sourceName)}</a>.</em></p>`,
  ].join("\n");
}
