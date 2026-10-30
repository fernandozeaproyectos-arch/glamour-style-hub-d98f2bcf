/* ============================================================
   MÓDULO DE PARAFRASEO EDITORIAL — glosario extenso, sin IA.

   Reglas de veridicidad:
   1. Solo se sustituyen términos por variantes del mismo dominio
      semántico y con la MISMA concordancia (género/número).
   2. Antes de sustituir se protegen: citas textuales, nombres
      propios, marcas, números y porcentajes. El dato duro es
      intocable.
   3. La variación es determinista (hash del enlace + oración):
      la misma noticia produce siempre el mismo texto.
   4. Las citas entre comillas nunca se parafrasean (verbatim).
   ============================================================ */
import { hashSeed } from './text';

/** Término exacto → variantes seguras (mismo género/número). */
const GLOSARIO: Record<string, string[]> = {
  // ── Certámenes ──
  'certamen': ['concurso', 'torneo'],
  'certámenes': ['concursos', 'torneos'],
  'reinado': ['certamen', 'concurso'],
  'reinados': ['certámenes', 'concursos'],
  'candidata': ['aspirante', 'concursante', 'delegada'],
  'candidatas': ['aspirantes', 'concursantes', 'delegadas'],
  'candidato': ['aspirante', 'concursante'],
  'delegada': ['representante', 'concursante'],
  'delegadas': ['representantes', 'concursantes'],
  'concursante': ['participante'],
  'concursantes': ['participantes'],
  'participante': ['concursante'],
  'participantes': ['concursantes'],
  'ganadora': ['vencedora'],
  'ganadoras': ['vencedoras'],
  'ganador': ['vencedor'],
  'finalista': ['aspirante al título'],
  'finalistas': ['aspirantes al título'],

  // ── Personas / público ──
  'celebridad': ['estrella', 'figura', 'artista'],
  'celebridades': ['estrellas', 'figuras', 'artistas'],
  'famoso': ['reconocido'],
  'famosos': ['reconocidos'],
  'famosa': ['reconocida'],
  'famosas': ['reconocidas'],
  'actriz': ['intérprete', 'protagonista'],
  'actor': ['intérprete'],
  'cantante': ['artista', 'intérprete'],
  'artista': ['intérprete'],
  'presentadora': ['moderadora', 'animadora'],
  'presentador': ['conductor', 'animador'],
  'fans': ['seguidores', 'aficionados'],
  'aficionados': ['seguidores'],
  'seguidores': ['aficionados'],

  // ── Moda / eventos ──
  'gala': ['ceremonia', 'velada'],
  'ceremonia': ['gala', 'velada'],
  'espectáculo': ['show', 'montaje'],
  'espectáculos': ['shows'],
  'tendencia': ['corriente', 'manía'],
  'tendencias': ['corrientes'],
  'trend': ['tendencia'],
  'colección': ['línea'],
  'colecciones': ['líneas'],
  'outfit': ['conjunto'],
  'look': ['conjunto'],
  'histórico': ['inédito'],
  'histórica': ['inédita'],
  'históricos': ['inéditos'],
  'históricas': ['inéditas'],

  // ── Premios ──
  'premio': ['galardón', 'reconocimiento'],
  'premios': ['galardones', 'reconocimientos'],
  'galardón': ['reconocimiento', 'trofeo'],
  'trofeo': ['galardón'],

  // ── Verbos (3.ª persona) ──
  'se celebrará': ['se realizará', 'se desarrollará', 'se llevará a cabo'],
  'se celebra': ['se realiza', 'se desarrolla', 'se lleva a cabo'],
  'se celebró': ['se llevó a cabo', 'se realizó', 'se desarrolló'],
  'se celebran': ['se realizan', 'se llevan a cabo'],
  'anunciaron': ['dieron a conocer', 'revelaron', 'confirmaron'],
  'anunció': ['dio a conocer', 'confirmó', 'reveló'],
  'anuncian': ['dan a conocer', 'revelan', 'confirman'],
  'anuncia': ['da a conocer', 'confirma', 'revela'],
  'participará': ['competirá', 'tomará parte'],
  'participaron': ['compitieron', 'tomaron parte'],
  'participó': ['compitió', 'tomó parte'],
  'participa': ['compite', 'toma parte'],
  'asistirán': ['acudirán', 'estarán presentes'],
  'asistió': ['acudió', 'estuvo presente'],
  'ganó': ['se llevó', 'obtuvo'],
  'gana': ['se lleva', 'obtiene'],
  'obtuvo': ['logró', 'se llevó'],
  'obtiene': ['logra', 'se lleva'],
  'conquistó': ['se quedó con', 'obtuvo'],
  'confesó': ['reveló'],
  'confiesa': ['revela'],
  'declaró': ['afirmó'],
  'aseguró': ['afirmó'],
  'explicó': ['detalló', 'precisó'],
  'detalló': ['precisó', 'explicó'],
  'señaló': ['apuntó', 'indicó'],
  'subrayó': ['enfatizó'],
  'destacó': ['resaltó'],
  'regresó': ['volvió'],
  'regresará': ['volverá'],
  'publicó': ['difundió'],
  'difundió': ['hizo público'],
  'reveló': ['hizo público'],
  'reunirá a': ['convocará a'],
  'reunió a': ['convocó a'],
  'abrió': ['inauguró'],
  'compiten': ['aspiran', 'luchan'],
  'competirá': ['aspirará', 'luchará'],
  'llegará a': ['arribará a'],
  'llegó a': ['arribó a'],
  'visitará': ['recorrerá'],

  // ── Conectores / expresiones ──
  'además,': ['asimismo,', 'por otra parte,', 'por añadidura,'],
  'además': ['asimismo', 'igualmente'],
  'también': ['igualmente', 'a la par'],
  'sin embargo,': ['no obstante,', 'pese a ello,'],
  'no obstante,': ['sin embargo,', 'con todo,'],
  'hasta el momento': ['por ahora', 'hasta ahora'],
  'en el marco de': ['dentro de', 'en el contexto de'],
  'aproximadamente': ['cerca de', 'en torno a'],
  'de igual forma,': ['del mismo modo,'],
  'en total': ['en conjunto'],

  // ── Ola 2: vida social / relaciones ──
  'matrimonio': ['enlace'],
  'romance': ['noviazgo'],
  'ruptura': ['separación', 'distanciamiento'],
  'fama': ['notoriedad'],
  'éxito': ['triunfo'],
  'éxitos': ['triunfos'],
  'celebración': ['festividad'],
  'aniversario': ['conmemoración'],
  'reunión': ['encuentro'],
  'encuentro': ['reunión'],
  'anuncio': ['aviso'],
  'declaraciones': ['afirmaciones'],
  'elegancia': ['sofisticación'],
  'vestuario': ['atuendo'],
  'boda': ['matrimonio'],
  'bodas': ['matrimonios'],

  // ── Ola 2: moda y belleza ──
  'cabello': ['pelo'],
  'perfume': ['fragancia'],
  'fragancia': ['perfume'],
  'esmalte': ['laca'],
  'bikini': ['bañador'],
  'estilista': ['asesor de imagen'],
  'sofisticado': ['refinado'],
  'sofisticada': ['refinada'],
  'bronceado': ['tostado'],
  'melena': ['cabellera'],

  // ── Ola 2: verbos ──
  'asegura': ['afirma'],
  'estrenó': ['presentó'],
  'estrenará': ['presentará'],
  'difundirá': ['hará público'],
  'conquistará': ['obtendrá', 'alzará'],
  'continuará': ['proseguirá'],
  'continuó': ['prosiguió'],
  'continúa': ['sigue'],
  'recordó': ['rememoró'],
  'recuerda': ['rememora'],
  'esperan': ['aguardan'],
  'visitó': ['recorrió'],
  'presumió': ['alardeó'],
  'defendió': ['respaldó'],
  'defiende': ['respalda'],
  'sostiene': ['mantiene'],
  'anunciará': ['dará a conocer', 'revelará'],
  'elogió': ['ensalzó'],
  'elogia': ['ensalza'],

  // ── Ola 2: conectores / expresiones de tiempo ──
  'por eso': ['por esa razón'],
  'por otro lado,': ['por otra parte,'],
  'al final': ['a la postre'],
  'pronto': ['en breve'],
  'a mediados de': ['en pleno'],
  'las primeras horas de': ['a primera hora de'],
};

/** Aperturas editoriales ocasionales (verídicas: el material
 * proviene de la fuente publicada). */
const APERTURAS = [
  'Según la información publicada, ',
  'De acuerdo con lo difundido, ',
  'De acuerdo con lo relatado por el medio, ',
  'Según lo recogido en la cobertura, ',
];

const ORDEN_CLAVES = Object.keys(GLOSARIO)
  .filter((k) => Array.isArray(GLOSARIO[k]) && GLOSARIO[k].length > 0)
  .sort((a, b) => b.length - a.length);

function escapeRx(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function capitalizar(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * Reescribe una oración aplicando el glosario de variantes.
 * - Protege citas «…»/"…", nombres propios y cifras.
 * - Elige la variante con hash determinista (enlace + índice).
 */
export function parafrasearOracion(oracion: string, seed: string, idx: number): string {
  // Oraciones muy cortas o vacías: se quedan como están.
  if (oracion.length < 45) return oracion;

  // 1) Proteger fragmentos intocables con ids en MINÚSCULAS (\u0002aa\u0002):
  //    ni el regex de cifras ni el de mayúsculas pueden morderlos.
  const protegidos: string[] = [];
  let contador = 0;
  const proteger = (m: string): string => {
    protegidos.push(m);
    let n = contador++;
    let id = '';
    do {
      id = String.fromCharCode(97 + (n % 26)) + id;
      n = Math.floor(n / 26) - 1;
    } while (n >= 0);
    return `\u0002${id}\u0002`;
  };

  let t = oracion
    .replace(/«[^»]*»/g, proteger)
    .replace(/[“][^“”]*[”]/g, proteger)
    .replace(/"[^"“]+"/g, proteger)
    .replace(/\d[\d.,:%°]*\b/g, proteger)
    .replace(/\p{Lu}[\p{L}'’]*(?:\s+\p{Lu}[\p{L}'’]*)*/gu, proteger);

  // 2) Sustituciones del glosario (de la clave más larga a la más corta).
  for (const clave of ORDEN_CLAVES) {
    const variantes = GLOSARIO[clave];
    const rx = new RegExp(
      `(?<![\\p{L}])${escapeRx(clave)}(?![\\p{L}])`,
      'giu',
    );
    t = t.replace(rx, (m) => {
      const v = variantes[hashSeed(`${seed}:${idx}:${m.toLowerCase()}`) % variantes.length];
      return v;
    });
  }

  /* 3) Apertura editorial ocasional (determinista, ~1 de cada 5).
     Si la oración arranca con un fragmento protegido (nombre propio,
     cifra…) no se minúsculiza: nombres y datos son intocables. */
  if (
    t.length > 90
    && !t.startsWith('\u0002')
    && hashSeed(`${seed}:${idx}:apertura`) % 5 === 0
  ) {
    const ap = APERTURAS[hashSeed(`${seed}:${idx}:apertura2`) % APERTURAS.length];
    t = `${ap}${t.charAt(0).toLowerCase()}${t.slice(1)}`;
  }

  // 3b) Espacios colgados del fuente antes de la puntuación.
  t = t.replace(/\s+([,.;:])/g, '$1');

  // 4) Restaurar los fragmentos protegidos (ids en minúsculas: a=0).
  t = t.replace(/\u0002([a-z]{1,4})\u0002/g, (_m, id: string) => {
    let n = 0;
    for (const ch of id) n = n * 26 + (ch.charCodeAt(0) - 97);
    return protegidos[n] ?? '';
  });

  // 5) Red de seguridad: ningún carácter de control ni marcador raro
  //    sobrevive jamás en el texto final.
  t = t.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\uFFFD\u0002]/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  // 6) La oración empieza con mayúscula (si es una letra minúscula).
  return /^[a-záéíóúüñ]/.test(t) ? capitalizar(t) : t.trim();
}
