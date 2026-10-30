/* Utilidades de texto para el motor de redacción (sin IA).
   Todo lo que "sabe" el sistema proviene del texto del feed:
   nunca se inventan datos, solo se reorganizan. */

export function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    /* Decodificar TODAS las entidades, incluidas las numéricas
       (&#x27; &#39; &#243; …) que antes se colaban en el texto. */
    .replace(/&#x([0-9a-f]+);/gi, (_m, h: string) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_m, d: string) => String.fromCharCode(Number(d)))
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, '\u2019')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&mdash;/g, '\u2014')
    .replace(/&ndash;/g, '\u2013')
    .replace(/&hellip;/g, '\u2026')
    .replace(/&[a-z]+;/gi, ' ')
    /* Caracteres extraños: reemplazo Unicode, control, BOM, soft hyphen. */
    .replace(/\uFFFD/g, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B\u00AD\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Divide en oraciones. Protege abreviaturas comunes antes de cortar. */
export function splitSentences(text: string): string[] {
  const ABBREV = /\b(Sr|Sra|Sres|Dr|Dra|Drs|Lic|ESTA|ESTAS|vs|etc|av|Av|Mr|Ms|St|no|No|Nro|EE\.UU|EE\. UU)\./g;
  const guarded = text.replace(ABBREV, (m) => m.replace(/\./g, '\u00b6'));
  const parts = guarded
    .replace(/([!?]|([.]))\s+(?=[\u00bf\u00a1\u00c0-\u00ffA-Z\u0410-\u044f"(\u201c])/g, '$1\u0001')
    .replace(/([.!?])\s+(?=[A-Z\u00c1\u00c9\u00cd\u00d3\u00da\u00d1\u00bf\u00a1"])/g, '$1\u0001')
    .split('\u0001');
  return parts
    .map((s) => s.replace(/\u00b6/g, '.').replace(/^[\s"(\u201c]+|[\s"()\u201d]+$/g, '').trim())
    .filter((s) => s.length >= 25 && /[aeiou]/.test(s) && /[.,;:!/)\-"]|(?<=[a-z])$/.test(s));
}

/** Secuencia de 2-4 palabras capitalizadas = entidad mencionada (heurística). */
export function extractEntities(text: string): string[] {
  const re = /(?:[A-Z\u00c1\u00c9\u00cd\u00d3\u00da\u00d1][\u00e1\u00e9\u00ed\u00f3\u00fa\u00f1a-z\u00c1\u00c9\u00cd\u00d3\u00da\u00d1A-Z]+\s?){2,4}/g;
  const matches = text.match(re) ?? [];
  const singleRe = /\b[A-Z\u00c1\u00c9\u00cd\u00d3\u00da\u00d1][\u00e1\u00e9\u00ed\u00f3\u00fa\u00f1a-z]{3,}\b/g;
  const singles = text.match(singleRe) ?? [];
  const STOP = new Set([
    'This', 'Este', 'Esta', 'Estos', 'Estas', 'Como', 'Cuando', 'Donde', 'Porque',
    'Aunque', 'Ahora', 'Luego', 'Despues', 'Segun', 'Podria', 'Debe', 'Sigue',
    'Video', 'Foto', 'Archivo', 'Redaccion', 'Serie', 'Temporada', 'Ademas',
  ]);
  const found = new Set<string>();
  const consider = (raw: string) => {
    const clean = raw.replace(/\s+$/, '');
    if (clean.length < 4) return;
    if (STOP.has(clean)) return;
    if (/^\d/.test(clean)) return;
    found.add(clean);
  };
  matches.forEach(consider);
  singles.forEach(consider);
  return [...found].slice(0, 12);
}

/** Detecta fechas en español ("15 de noviembre", "la próxima edición") . */
export function extractSpanishDate(text: string): Date | null {
  const months: Record<string, number> = {
    enero: 0, febrero: 1, marzo: 2, abril: 3, mayo: 4, junio: 5,
    julio: 6, agosto: 7, septiembre: 8, setiembre: 8, octubre: 9, noviembre: 10, diciembre: 11,
  };
  const m = text.match(/(\d{1,2})\s+(?:de\s+)?(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)(?:\s+(?:de|del)\s+(\d{4}))?/i);
  if (!m) return null;
  const day = parseInt(m[1], 10);
  const month = months[m[2].toLowerCase()];
  let year = m[3] ? parseInt(m[3], 10) : new Date().getFullYear();
  if (new Date(year, month, day).getTime() < Date.now() - 30 * 86400000) year += 1;
  return new Date(year, month, day);
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 90)
    .replace(/-+$/, '');
}

/** Hash determinista → el mismo ítem produce SIEMPRE el mismo resultado. */
export function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Elección determinista dentro de un banco de variantes. */
export function pick<T>(bank: readonly T[], seed: number): T {
  return bank[seed % bank.length];
}

/** Recorte que no corta palabras a la mitad. */
export function smartTruncate(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastSpace = cut.lastIndexOf(' ');
  return `${cut.slice(0, lastSpace > 30 ? lastSpace : max)}`;
}
