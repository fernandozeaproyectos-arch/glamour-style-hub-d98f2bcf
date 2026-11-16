/* ============================================================
   MOTOR DE REDACCIÓN EDITORIAL — sin IA, con plantillas.

   Reglas de veridicidad:
   1. Todos los hechos provienen del feed y de la nota original
      (texto completo descargado en la ingesta).
   2. Las citas van verbatim, entre comillas.
   3. Todo artículo termina con la atribución a su fuente.
   4. La variación estilística es determinista (hash del enlace):
      el mismo contenido produce siempre el mismo texto.
   ============================================================ */
import { cleanSourceMaterial, hasInterfaceText } from './source-content';
import type { BodyBlock } from '@/lib/v2/types';
import {
  extractEntities, hashSeed, pick, smartTruncate,
  slugify, splitSentences, stripHtml,
} from '@/lib/v2/ingest/text';
import { parafrasearOracion } from '@/lib/v2/ingest/glosario';

export interface FeedItem {
  title: string;
  content: string | null; // description / content:encoded (puede traer HTML)
  link: string;
  pubDate: Date | string;
  sourceName: string;
  categoryName: string;
  countryLabel?: string | null;
  /** Texto completo extraído de la nota original (párrafos del HTML). */
  extraText?: string | null;
}

export interface DraftArticle {
  slug: string;
  title: string;
  lead: string;
  body: BodyBlock[];
  impact: number;
}

const FACTS_HEADINGS = ['Los hechos principales', 'Lo que se sabe hasta ahora', 'Puntos clave', 'Los datos duros del caso', 'Claves de la historia', 'Lo esencial, en breve'] as const;
const CONTEXT_HEADINGS = ['El contexto', 'Marco de la historia', 'En detalle', 'Los antecedentes', 'Para entender la historia', 'De dónde viene la noticia'] as const;
const DEVELOPMENT_HEADINGS = ['El desarrollo de la historia', 'La nota completa', 'Detalles adicionales', 'La historia en profundidad', 'Todo lo que se ha revelado', 'Elementos adicionales'] as const;

function titleCaseFirst(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Pasador de ruido a nivel de TEXTO (antes de trocear en oraciones):
 *  restos HTML, botones de navegación («Ver más», «Leer más»), invitaciones
 *  a las redes sociales, métricas de recetas y rótulos de redacción.
 *  Jamás sobrevive un metadato dentro del cuerpo de una nota. */
function stripTextNoise(t: string): string {
  return t
    // Restos de HTML/Atributos que la página arrastró
    .replace(/<[^>]{1,200}>/g, ' ')
    .replace(/\b(?:target|href|class|rel|src)\s*=\s*"[^"]{0,120}"/gi, ' ')
    .replace(/\bhttps?:\/\/\S{6,140}\b/g, ' ')
    // Botones de navegación del medio
    .replace(/\s*\b(?:ver|lee(?:r)?)\s+m[áa]s\b\s*:?\s*/gi, ' ')
    .replace(/\s*\b(?:seguir|continuar|continu[eé]|go on)\s+leyendo\b\s*/gi, ' ')
    // Invitaciones a redes: "Síguenos en X", "Seguir en Instagram (@usuario)…"
    .replace(/\s*\b(?:s[íi]guenos|s[íi]guel[oa]s?|[sg][íi]gueme|follow(?:ers)?(?:us)?|enc[uú]a?ntr[aáremos]nos)\s+(?:en|a|por|via)\s+(?:twitter|\bx\b|facebook|instagram|tiktok|youtube|twitch|snapchat|linkedin|whatsapp|telegram)\b[^.!?;]{0,80}/gi, ' ')
    .replace(/\s*\b(?:entr(?:ar|a|á)\s+(?:al|a\s*la|a\s*los|a\s*las|al)?\s*(?:link|enlace)\b|el\s+(?:link|enlace)\s*:)[^.!?;]{0,80}/gi, ' ')
    .replace(/\s*\bredes\s+sociales\b[^.!?;]{0,60}/gi, ' ')
    // Rótulos de byline sueltos: "Redacción ED.", "Redacción Glamour"… (residuo)
    .replace(/\s*redacci[óo]n\s+[A-ZÁÉÍÓÚÑ][\wáéíóúüñ.]{0,18}\.\s*(?=[A-ZÉÍÓÚÑÁÍÓÚ¿¡«"])/g, ' ')
    // Métricas de recetas y datos de fichero de cocina
    .replace(/\s*\d{1,3}\s*(?:min(?:utos)?|h)\s+(?:f[áa]cil(?:es)?|medio|media|dif[ií]cil)\b(?:\s+\d{1,2}\s+comensales?)?\s*/gi, ' ')
    .replace(/\s*\d{1,2}\s+comensales?\.?\s*/gi, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** Red de seguridad publishing: jamás caracteres de control, marcadores
 * internos o de reemplazo sobreviven en el texto que llega al portal. */
function scrubWeird(x: string): string {
  return x
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\uFFFD]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanHeadline(raw: string): string {
  let t = raw
    .replace(/\[[^\]]*]/g, '')       // corchetes [foto]/[video]
    .replace(/\|.*$/, '')
    .replace(/\s*\([^)]{0,30}\)$/, '') // aclaraciones del final
    .replace(/!+/g, '')
    .replace(/\s+[-—]\s+[\s\S]*$/, '')
    // Titular cortado por el sufijo del medio dejando un fragmento trunco
    // tras ":" (…heredadas de sus padres: las) → se elimina ese fragmento.
    .replace(/:\s*(?:la|el|los|las|un|una|unos|unas|su|sus|de|del|que|y|e|o|u)\s*$/i, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[:;,.\-]+$/, '');
  // CRÍTICO: los titulares NUNCA se recortan a mitad de frase. Se conservan
  // íntegros hasta 150 caracteres; solo si la fuente manda uno desbordado se
  // acorta por el último corte natural de frase (coma, dos puntos, guion)
  // y se despeluzan las palabras colgantes del final.
  const MAX_TITULAR = 150;
  if (t.length > MAX_TITULAR) {
    const cut = t.slice(0, MAX_TITULAR);
    let best = -1;
    for (const sep of [',', ':', ';', ' – ', ' — ', ' - ']) {
      const ix = cut.lastIndexOf(sep);
      if (ix > MAX_TITULAR * 0.55 && ix > best) best = ix + sep.length;
    }
    const lastSpace = cut.lastIndexOf(' ');
    t = best > 0 ? cut.slice(0, best).trim()
      : lastSpace > MAX_TITULAR * 0.6 ? cut.slice(0, lastSpace).trim()
      : cut.trim();
  }
  // Ningún titular acaba en artículo/preposición/conjunción colgante.
  let guard = 0;
  while (guard++ < 4 && COLGANTE_RX.test(t)) t = t.replace(COLGANTE_RX, '').trim();
  t = t.replace(/[;:,.\\-]+$/, '');
  return titleCaseFirst(t);
}

function extractQuotes(text: string): string[] {
  const found = text.match(/[«"\u201c\u201d]([^«»"\u201c\u201d]{40,260})[»"\u201c\u201d]/g) ?? [];
  return found
    .map((q) => q.replace(/[«»"\u201c\u201d]/g, '').trim())
    .filter((q) => {
      if (q.split(' ').length < 6) return false;
      // Un resto de atribución (", expresó su familia en un comunicado…")
      // no es una cita: la cita real comienza limpia, sin colas de redacción.
      if (/^[.,;:…»"”)]/.test(q)) return false;
      if (/^(?:además|pero|porque|según|expresó|expresa|señaló|señalaba|declaró|declaraba|afirmó|aseguró|comentó|indicó|precisó|advirtió|añadió|comunicado|concluyó|ponderó)\b/i.test(q)) return false;
      if (/\b(?:expresó\s|señala(?:ba|ron)?\s|añadi(?:ó|eron)\s|comunicado\b)/i.test(q.slice(-60))) return false; // cola atributiva
      return true;
    })
    .slice(0, 1);
}

/** Elimina oraciones exactamente repetidas conservando el orden. */
function dedupe(sentences: string[]): string[] {
  const seen = new Set<string>();
  return sentences.filter((s) => {
    const k = s.toLowerCase().replace(/\s+/g, ' ').trim();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** Quitar créditos de foto pegados al final de la oración (… / Getty Images). */
function stripPhotoCredit(s: string): string {
  return s
    .replace(/\s*[\/|·—–-]{1,2}\s*(?:getty\s*images|afp|reuters|efe|associated press|\bap\b|archivo|captura(?: de pantalla)?|instagram|facebook|twitter|twitch|youtube)\s*[.:\u201d»»]*\s*$/i, '')
    .replace(/\s*(?:foto[s]?:?|imagen:?)\s*(?:getty\s*images|afp|reuters|efe|archivo|cortes[ií]a[^.]*)\s*[.:\u201d»»]*\s*$/i, '');
}

/** Oraciones que son metadatos de widgets y no periodismo: se descartan. */
const JUNK_SENTENCE_RX = new RegExp([
  'hecho (?:con|por) (?:ia|una inteligencia|la inteligencia)', 'generado (?:con|por) ia',
  'este resumen', 'resumen (?:normal|detallado|breve)', '^(?:el chisme|normal)',
  'si tienes (?:alguna|cualquier|cierta) duda', 'te invitamos a (?:leer|dejarnos)',
  'leer (?:el|la) (?:art[ií]culo|nota) (?:completo|original)',
  'escrib[eí] a continuaci[oó]n', 'correo de la persona', 'envi[aá]r(?:le)? este art',
  'comparte ?(esta|este|la|el) ', 'comparte esta', 'compártelo con', 'env[íi]a(?:r)? a un amigo',
  'distribuid[oa] por', 'ver esta publicaci', 'una publicaci[oó]n (compartida|de)',
  'reportar un error', 'reporte enviado', 'recibimos la informaci[oó]n', 'nos enviaste',
  'es opcional', 'haz clic', 'clic aqu[ií]', 'click here', 'no dejes de leer',
  'más de (pulzo|infobae)', '(?:tambi[eé]n )?(?:puede|te) (?:tambi[eé]n )?interesar',
  'encuentra m[aá]s (contenido|noticias)', 'convocatoria interna', 'abren convocatoria',
  'sigue toda la informaci', '[úu]nete al canal', 'descarga nuestra app',
  'habilita las notificaciones', 'activa las notificaciones', 'permite las notificaciones',
  'ver comentarios', 'deja tu comentari', 'registrarse para comentar', 'inicia sesi[oó]n',
  'suscr[ií]bete', 'newsletter', 'cookies?', 'publicidad', 'anunci[oó]s? patrocinad',
  'contenido patrocinad', 'contenido exclusivo para suscriptores', 'info exclusiva',
  'se modifica este contenido', 'la [ií]nea de abajo', 'mis Noticias',
  // Créditos y widgets de metadatos de portales (REUTERS/Mario Anzuoni) … Guardar
  '^(?:reuters|getty|afp|efe|ap)[ /]', '^(?:guardar|guardad[oa])\\b',
  '\\b\\d{1,2}\\s+(?:oct|nov|ene|feb|mar|abr|may|jun|jul|ago|sep|dic),\\s*20\\d\\d',
  '\\d{1,2}[:.]\\d{2}\\s+(?:a\\. m\\.|p\\. m\\.)',
  // Widgets "Agregar Infobae en WhatsApp", "Compartir en Telegram"…
  '^(?:agregar|compartir|enviar) ',
  // Fragmentos HTML supervivientes y botones "Seguir leyendo"
  '^<', '\\bclass=', '\\bseguir leyendo\\b', '\\bcookie', '\\bhref=',
  // Chrome de menú de navegación de portales (Vogue, "Buscar Buscar"…)
  '^(?:buscar\\s+buscar|open navigation|menu red carpet)\\b',
  '\\bopen navigation menu\\b',
  // Botones "Save Story / Guarda esto" (widgets de guardado) sueltos
  '\\bsave story\\b', '\\bguarda esto\\b', '\\bguardar esto\\b', '\\bsave this story\\b',
  // Letra pequeña legal de la fuente ("Prohibida la reproducción total o parcial…")
  'prohibid[oa] la reproducci[óo]n', 'reproducci[óo]n total o parcial',
  'derechos reservados', 'queda prohibida', 'prohibida su copia',
  // Numeración de galerías de fotos: "1/8 Sebastián Yatra … 5/8 Con increíble traje."
  '\\b\\d{1,2}/\\d{1,3}\\b',
  // Fichas de recetas y rótulos de redacción (metadatos, no periodismo)
  '\\bcomensales?\\b', 'dificultad\\s*:', '^\\bingredientes?\\b', 'preparaci[óo]n\\s*:',
  '^(?:ver|lee(?:r)?)\\s+m[áa]s\\b', '^\\bredacci[óo]n\\b',
].join('|'), 'i');

/** Prefijos de metadatos de portales pegados al arranque del texto:
 * husos horarios (EST), botones (Guardar), timestamps (22 Oct, 2026 …). */
const LEAD_NOISE_RX = new RegExp(
  '^('
  + '\\d{1,2}\\s+(?:oct|nov|ene|feb|mar|abr|may|jun|jul|ago|sep|dic),?\\s*2\\d{3}\\s+'
  + '|\\d{1,2}[:.]\\d{2}\\s+'
  + '|[ap]\\.\\s*[mp]\\.\\s*'
  + '|(?:est|edt|pst|pdt)\\s+'
  + '|guardar\\s+'
  + ')+',
  'i',
);

function stripLeadNoise(s: string): string {
  return s.trim()
    // Rótulos telegráficos de agencia: "MÉXICO, D.F.-", "Madrid.-"…
    .replace(/^[\p{L} ,.;]{2,40}\.-\s+/iu, '')
    // Etiquetas de sección pegadas: "Fotogalerías entretenimiento …"
    .replace(/^(?:fotogaler[íi]as?\s+|entretenimiento\s+|v[íi]deos?\s+|fotos?\s+)+/i, '')
    // Firmas de autor pegadas a la oración: "Por Eva Blanco Medina 22 de octubre de 2026"
    .replace(/(?:^|\s)Por\s+(?:[\p{Lu}][\p{L}áéíóúüñ]+\s+){1,4}\d{1,2}\s+de\s+(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\b.*$/u, '')
    .replace(LEAD_NOISE_RX, '')
    .trim();
}

const COLGANTE_RX = /\s+(?:a|en|del|la|el|de|al|lo|los|las|un|una|unos|unas|y|e|o|u|con|que|por|para|su|sus|sin|según|través|pero|más|donde|cuando|ante|sobre|entre|hacia|desde|hasta|como|tras|mediante|cámara|favor|manera|fin)\s*$/i;

/** Cierra una oración: sin puntuación colgante, sin comilla sin cerrar y
 * sin acabar en preposición/artículo suelto (…normal en. → …normal.). */
function endSentence(s: string): string {
  let t = s.replace(/\s+/g, ' ').trim();
  // Comilla/cita abierta sin cerrar: corta ahí (fragmento truncado).
  for (const open of ['«', '“', '"']) {
    const closeIdx = t.lastIndexOf(open === '«' ? '»' : open);
    const openIdx = t.lastIndexOf(open);
    if (openIdx > -1 && openIdx > closeIdx) t = t.slice(0, openIdx).trim();
  }
  t = t.replace(/[;:,.\-~…»"']+\s*$/, '').trim();
  // Colgantes de una o dos palabras ('…a través.', '…el valle del.'):
  for (let i = 0; i < 3 && COLGANTE_RX.test(t); i++) {
    t = t.replace(COLGANTE_RX, '').trim();
  }
  return /[.!?…]$/.test(t) ? `${t}` : `${t}.`;
}

/** Limpia la lista de oraciones: quita créditos, metadatos y fragmentos triviales. */function cleanSentences(input: string[]): string[] {
  const out: string[] = [];
  for (const raw of input) {
    const cleaned = stripLeadNoise(stripPhotoCredit(raw)
      // Créditos de agencia incrustados: "REUTERS/Mario Anzuoni",
      // "(REUTERS/Kirsty Needham/Foto de archivo)"…
      .replace(/\(?\s*\b(?:reuters|getty\s*(?:images?)?|afp|efe|associated press)\s*\/\s*[A-Za-zÁÉÍÓÚÜÑáéíóúüñ .\-]*\)?/gi, ' ')
      .replace(/\(?\s*\b(?:ap photo)\b[^)]*\)?/gi, ' ')
      // Widgets de guardar/compartir pegados al texto:
      // "Save Story Guarda esto Save Story Guarda esto"…
      .replace(/(?:\b(?:save story|guarda esto|guardar esto|guarda esta historia|save this story|guarda la historia)\b[\s,·–-]*)+/gi, ' ')
      .replace(/[\u201d»»]+\s*$/, '')
      .replace(/\s*[¡!]?compart\w+ (?:esta|este|la|el) (?:nota|art[ií]culo|historia|post)[^.,;]*[.¡!]?\s*$/i, '')
      .replace(/\s+/g, ' ')
      .trim());
    // Tras despegar el widget puede quedar media oración huérfana.
    if (cleaned.length < 30) continue;
    if (JUNK_SENTENCE_RX.test(cleaned) || hasInterfaceText(cleaned)) continue;
    // (c) redacciones con mayúscula gritada o fragmentos sueltos
    const letters = cleaned.replace(/[^a-záéíóúüñA-ZÁÉÍÓÚÜÑ]/g, '');
    const upperRatio = letters ? letters.replace(/[^A-ZÁÉÍÓÚÜÑ]/g, '').length / letters.length : 0;
    if (upperRatio > 0.6 && cleaned.length < 90) continue; // Utilidades: "MIRA:", "FOTOS:", "VER MÁS"
    out.push(cleaned);
  }
  return out;
}

export function rewriteItem(item: FeedItem): DraftArticle | null {
  // Compare useful material AFTER removing interface paragraphs and junk sentences.
  const prepare = (raw: string) => dedupe(cleanSentences(splitSentences(stripTextNoise(stripHtml(cleanSourceMaterial(raw))))));
  const rssSentences = prepare(item.content ?? '');
  const pageSentences = prepare(item.extraText ?? '');
  const fromPage = pageSentences.join(' ').length > rssSentences.join(' ').length;
  const sentencesBase = fromPage ? pageSentences : rssSentences;
  const sentences = sentencesBase.map((s, i) => parafrasearOracion(s, item.link, i));
  const fullText = `${item.title}. ${sentences.join(' ')}`;
  const seed = hashSeed(item.link);

  if (sentences.length === 0) return null; // sin materia prima útil → no se publica

  // ── Titular profesional: el de la fuente (es factual y editorial), saneado.
  const title = cleanHeadline(item.title);
  const baseSlug = slugify(title);
  if (!baseSlug || baseSlug.length < 8) return null;

  const entities = extractEntities(fullText);
  const quotes = extractQuotes(fullText);
  const rich = fromPage && sentencesBase.join(' ').length > 600; // la nota completa está disponible

  // ── Lead/copete: la primera frase factual del texto fuente.
  const lead = endSentence(smartTruncate(sentences[0], 220));

  // ── Cuerpo completo (máximo aprovechamiento del material disponible) ──
  const body: BodyBlock[] = [];

  // 1) Párrafo de entrada: oraciones 1-3 (sin repetir la del copete).
  const intro = dedupe(sentences.slice(1).slice(0, rich ? 3 : 1))
    .map((s) => endSentence(smartTruncate(s, 320)))
    .join(' ');
  if (intro.trim().split(' ').length >= 8) {
    body.push({ type: 'p', text: intro });
  }

  // 2) Puntos clave: viñetas con oraciones distintas al intro.
  const factsStart = rich ? 4 : 2;
  const facts = sentences.slice(factsStart, factsStart + (rich ? 6 : 4)).map((s) => endSentence(smartTruncate(s, 240)));
  if (facts.length > 0) {
    body.push({ type: 'h2', text: pick(FACTS_HEADINGS, seed + 1) });
    body.push({ type: 'facts', items: facts });
  }

  // 3) El contexto / desarrollo: agrupa el resto en párrafos de 2-3 oraciones.
  const rest = sentences.slice(factsStart + (rich ? 6 : 4));
  const richParas = rich ? 3 : 1;
  if (rest.length > 0 && body.length > 0) {
    body.push({ type: 'h2', text: pick(CONTEXT_HEADINGS, seed + 2) });
    for (let g = 0; g < richParas && rest.length > 0; g++) {
      const chunk = rest.splice(0, rich ? 3 : 2).join(' ');
      const para = endSentence(smartTruncate(chunk, 700));
      if (para.trim().split(' ').length >= 8) {
        body.push({ type: 'p', text: /[.!?]$/.test(para) ? para : `${para}.` });
      }
    }
  }

  // 4) Desarrollo adicional si queda más material (solo con nota completa).
  if (rich && rest.length >= 2) {
    body.push({ type: 'h2', text: pick(DEVELOPMENT_HEADINGS, seed + 3) });
    const remaining = rest.slice(0, 9).join(' ');
    const para = endSentence(smartTruncate(remaining, 900));
    body.push({ type: 'p', text: /[.!?]$/.test(para) ? para : `${para}.` });
  }

  // 5) Cita verbatim si la hay.
  if (quotes.length > 0 && quotes[0]) {
    body.push({ type: 'quote', text: quotes[0] });
  }

  // 6) Impacto 1..5: cuántas oraciones/entidades/citas aporta el material.
  //    (Sin cierre editorial: el recuadro FUENTE del detalle ya cumple ese papel.)
  const impact = Math.min(5, 1 + Math.min(3, Math.floor(sentences.length / 4)) + (quotes.length > 0 ? 1 : 0));

  // Limpieza final del cuerpo: ningún titular de sección puede quedar
  // colgando sin contenido (p. ej. cuando las oraciones de esa sección
  // fueron descartadas por ser metadatos legales de la fuente).
  const bodyTidy: BodyBlock[] = [];
  for (let i = 0; i < body.length; i++) {
    const b = body[i];
    if (b.type === 'h2') {
      const next = body[i + 1];
      if (!next || next.type === 'h2') continue;
    }
    bodyTidy.push(b);
  }

  // Red de seguridad final sobre TODO lo que sale hacia la página.
  const bodyClean: BodyBlock[] = bodyTidy.map((b) => {
    if (b.type === 'facts' || b.type === 'list') {
      return { ...b, items: b.items.map((i) => scrubWeird(i)) };
    }
    return { ...b, text: scrubWeird(b.text) };
  });

  if (hasInterfaceText(JSON.stringify([title, lead, bodyClean]))) return null;
  return { slug: baseSlug, title: scrubWeird(title), lead: scrubWeird(lead), body: bodyClean, impact };
}

/** Slug final único: base del titular + sufijo determinista corto. */
export function finalizeSlug(base: string, link: string): string {
  const uid = hashSeed(link).toString(36).slice(0, 5);
  return `${base.slice(0, 80)}-${uid}`.toLowerCase();
}
