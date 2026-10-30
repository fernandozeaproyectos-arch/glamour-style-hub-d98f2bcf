/* ============================================================
   MOTOR DE AGENDA — ingesta de EVENTOS (sin IA)
   Alimenta la agenda desde lo que los feeds RSS ya capturan,
   en cada corrida del cron (30 min):
   - Detecta en las notas recientes EVENTOS anunciables:
     certámenes, premios, galas, conciertos, festivales,
     pasarelas, estrenos, ceremonias… con FECHA en el texto.
   - Extrae sin IA: fecha (español), hora, sede, ciudad y país.
   - CRÍTICO (igual que las noticias): un evento SOLO entra a la
     agenda con IMAGEN DE PORTADA VERIFICADA (og:image de la nota
     o del artículo; nunca sale un evento sin foto).
   - CRÍTICO 2: las portadas NO SE REPITEN entre eventos: la foto
     se elige de un piscina de candidatas EXCLUYENDO las ya usadas
     por otro evento; si no queda ninguna distinta, el evento no
     entra (nunca dos eventos con la misma foto).
   - Aporta descripción (la copetilla de la nota) y enlaza las
     noticias del evento vía events.keywords (patrones ILIKE).
   - Idempotente: dedupe por URL de fuente y por solapamiento de
     palabras clave del título (varias notas del mismo evento no
     generan filas repetidas).
   ============================================================ */
import { dbRead, dbWrite } from '@/lib/v2/db.server';
import { stripHtml } from '@/lib/v2/ingest/text';
import { fetchPageData, resolveImage } from '@/lib/v2/ingest/engine';

export interface AgendaResult {
  articlesScanned: number;
  candidates: number;
  created: number;
  updated: number;
  skippedNoImage: number;
  skippedDuplicates: number;
  imagesBackfilled: number;
  /** Eventos a los que se les quitó una portada repetida (se re-resuelve). */
  portadasRepetidasCorregidas: number;
}

/** Todas las portadas ya usadas por eventos vigentes. */
async function portadasUsadas(): Promise<Set<string>> {
  const { data: rows } = await dbRead().from('ge_events').select('image_url').not('image_url', 'is', null).neq('image_url', '');
  const set = new Set<string>();
  for (const r of rows ?? []) if (r.image_url) set.add(r.image_url.split('#')[0]);
  return set;
}

/** Fotos VERIFICADAS de las noticias ligadas a un evento (por keywords). */
async function imagenesDeArticulosLigados(kws: string[]): Promise<string[]> {
  if (kws.length === 0) return [];
  const orFilter = kws
    .slice(0, 8)
    .flatMap((k) => {
      const safe = k.replace(/[%,()]/g, ' ').trim();
      return [`title.ilike.%${safe}%`, `lead.ilike.%${safe}%`];
    })
    .join(',');
  const { data: rows } = await dbRead()
    .from('ge_articles')
    .select('image_url')
    .eq('status', 'published')
    .not('image_url', 'is', null)
    .or(orFilter)
    .order('published_at', { ascending: false })
    .limit(8);
  return (rows ?? []).map((r) => r.image_url).filter((u): u is string => !!u);
}

/** Elige una portada VERIFICADA que NINGÚN otro evento esté usando:
 *  recorre la piscina de candidatas descartando las repetidas. Registra
 *  la elegida en el registro de usadas (un solo uso por foto). */
async function fotoDistinta(candidatas: Array<string | null | undefined>, usadas: Set<string>): Promise<string | null> {
  const libres = candidatas.filter((u): u is string => !!u && usadas.has(u.split('#')[0]) === false);
  const foto = await resolveImage(libres);
  if (foto) usadas.add(foto.split('#')[0]);
  return foto;
}

/* ── Catálogo de ciudades → país ISO (los eventos del portal) ── */
const CITY_COUNTRY: Record<string, string> = {
  'méxico': 'MX', 'cdmx': 'MX', 'ciudad de méxico': 'MX', 'guadalajara': 'MX', 'monterrey': 'MX', 'puebla': 'MX', 'cancún': 'MX',
  'nueva york': 'US', 'new york': 'US', 'los ángeles': 'US', 'los angeles': 'US', 'las vegas': 'US', 'miami': 'US',
  'beverly hills': 'US', 'houston': 'US', 'chicago': 'US', 'atlanta': 'US', 'nashville': 'US', 'seattle': 'US',
  'bogotá': 'CO', 'bogota': 'CO', 'medellín': 'CO', 'medellin': 'CO', 'cartagena': 'CO', 'cali': 'CO', 'barranquilla': 'CO',
  'madrid': 'ES', 'barcelona': 'ES', 'oviedo': 'ES', 'sevilla': 'ES', 'valencia': 'ES', 'bilbao': 'ES', 'málaga': 'ES', 'marbella': 'ES',
  'san juan': 'PR', 'bangkok': 'TH', 'londres': 'GB', 'london': 'GB', 'parís': 'FR', 'paris': 'FR', 'milán': 'IT', 'milan': 'IT',
  'roma': 'IT', 'buenos aires': 'AR', 'lima': 'PE', 'quito': 'EC', 'santiago': 'CL', 'caracas': 'VE', 'tokio': 'JP', 'doha': 'QA',
};
const COUNTRY_NAMES_RX: Record<string, string> = {
  'méxico': 'MX', 'mexico': 'MX', 'estados unidos': 'US', 'ee. uu.': 'US', 'eeuu': 'US',
  'colombia': 'CO', 'españa': 'ES', 'puerto rico': 'PR', 'tailandia': 'TH', 'reino unido': 'GB',
  'francia': 'FR', 'italia': 'IT', 'argentina': 'AR', 'perú': 'PE', 'peru': 'PE', 'ecuador': 'EC', 'chile': 'CL', 'venezuela': 'VE',
  'república dominicana': 'DO', 'tanzania': 'TZ', 'japón': 'JP', 'arabia saudita': 'SA', 'india': 'IN', 'filipinas': 'PH',
};

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS_SEM = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

/** Categorías de evento → marcadores fuertes de titular (sin IA).
 *  Con límites de palabra: «se engalana» NO es una gala. */
const CATEGORIAS: Array<{ cat: string; rx: RegExp }> = [
  { cat: 'certamen', rx: /miss (?:universo|mundo|grand|international|teen)|certamen de belleza|corona de miss|señorita /i },
  { cat: 'premios', rx: /\bpremios?\b|latin\s?grammy|los\s?grammy|\bóscars?\b|\boscars?\b|golden globes|\bgoyas?\b|\bemmys?\b|sag awards|critics choice|persona del año/i },
  { cat: 'gala', rx: /\bgalas?\b|met gala|alfombra roja|\bsoirée\b|cena de gala/i },
  { cat: 'pasarela', rx: /\bdesfiles?\b|\bpasarelas?\b|fashion week|semana de la moda/i },
  { cat: 'festival', rx: /\bfestivales?\b/i },
  { cat: 'concierto', rx: /\bconciertos?\b|\bgiras?\b|\btour\b|\bshow\b\s+de/i },
  { cat: 'estreno', rx: /\bdocumentales?\b|estreno de la (?:serie|película)|\bse estrena\b|\bpremiere\b/i },
  { cat: 'ceremonia', rx: /\bceremonia|entrega de (?:l[oa]s?) premios/i },
];

/** Titulares que NO son un evento (recopilaciones de planes, guías, listas). */
const RE_SKIP_TITULO = /(los\s+)?mejores\s+planes|\bplanes?\s+d[eo]\b|\bplan\s+d[eo]\b|qu[eé]\s+hacer\s+(en|el|este)|agenda\s+d[eo]s?(?:l|e)\s|gu[ií]a\s+(de|con)|ideas\s+d[eo]|recomendaciones?\s+d[eo]/i;

const RE_SEDE = /\ben (?:el|la) ((?:Teatro|Auditorio|Coliseo|Estadio|Palacio|Arena|Museo|Foro|Metropolitan|Royal|Estadio Azteca|MGM Grand)[A-Za-zÁÉÍÓÚÜÑáéíóúüñ'’ ]{0,42})/;
const STOPWORDS = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'en', 'por', 'y', 'o', 'a', 'con', 'su', 'para', 'que', 'al', 'fecha', 'horario', 'todo', 'sobre', 'cuando', 'sera', 'será', 'habra', 'habrá']);

/* ── Extracción de FECHA en español ── */
function parseFecha(texto: string, now: Date): Date | null {
  const limpio = stripHtml(texto);
  // 1) «24 de noviembre de 2026» o «24 de noviembre»
  const m = limpio.match(/(\d{1,2}) de (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)(?: de (20\d{2}))?/i);
  if (m) {
    const dia = clamp(parseInt(m[1], 10), 1, 31);
    const mesIdx = MESES.indexOf(normMes(m[2]));
    const nowY = now.getUTCFullYear();
    let anio = m[3] ? parseInt(m[3], 10) : nowY;
    if (mesIdx < 0) return null;
    // El año no mencionado: si el mes «ya pasó» este año es del próximo.
    const d = new Date(Date.UTC(anio, mesIdx, dia, 0, 0, 0));
    if (!m[3] && d.getTime() < now.getTime() - 2 * 86400000) d.setUTCFullYear(nowY + 1);
    return validar(d, now);
  }
  // 2) ISO: 2026-11-24
  const iso = limpio.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (iso) return validar(new Date(Date.UTC(+iso[1], +iso[2] - 1, +iso[3])), now);
  // 3) «este viernes», «el próximo sábado» (relativo a la fecha de la nota)
  const diaSem = limpio.match(/(?:este|esta|el próximo|el siguiente|el que viene)\s+(domingo|lunes|martes|miércoles|jueves|viernes|sábado)/i);
  if (diaSem) {
    const target = DIAS_SEM.indexOf(normMes(diaSem[1]));
    const d = new Date(now.getTime());
    d.setUTCHours(0, 0, 0, 0);
    for (let i = 1; i <= 14; i++) {
      d.setTime(d.getTime() + 86400000);
      if (d.getUTCDay() === target) break;
    }
    return validar(d, now);
  }
  return null;
}
function normMes(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace('setiembre', 'septiembre');
}
function clamp(n: number, a: number, b: number): number { return Math.max(a, Math.min(b, n)); }
function validar(d: Date, now: Date): Date | null {
  const ms = d.getTime();
  if (ms < now.getTime() - 2 * 86400000) return null;          // pasado antiguo
  if (ms > now.getTime() + 500 * 86400000) return null;        // demasiado lejos
  return d;
}
function parseHora(texto: string): string | null {
  const m = stripHtml(texto).match(/(?:a las|a partir de las|desde las|comienza a las)\s+(\d{1,2})(?:[:.](\d{2}))?\s*(?:h\.)?\s*(?:horas)?/i);
  if (!m) return null;
  const h = clamp(parseInt(m[1], 10), 0, 23);
  const min = m[2] ? clamp(parseInt(m[2], 10), 0, 59) : 0;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

/* ── Sede / ciudad / país ── */
function extraerSede(texto: string): string | null {
  const m = stripHtml(texto).match(RE_SEDE);
  if (!m) return null;
  let sede = m[1].trim().replace(/\s+(de|del|en|y|,)\s*$/i, '');
  if (sede.length > 46) sede = sede.slice(0, 46).replace(/\s+\S*$/, '');
  return sede;
}
function extraerLugar(texto: string, sede: string | null): { city: string | null; country: string | null } {
  void sede;
  const t = stripHtml(texto).toLowerCase();
  for (const [ciudad, country] of Object.entries(CITY_COUNTRY)) {
    if (t.includes(ciudad)) return { city: titleize(ciudad), country };
  }
  for (const [nombre, code] of Object.entries(COUNTRY_NAMES_RX)) {
    if (t.includes(nombre)) return { city: null, country: code };
  }
  return { city: null, country: null };
}
function titleize(s: string): string {
  return s.replace(/(^|\s|-)\p{L}/gu, (c) => c.toUpperCase());
}

function tituloEvento(titular: string): string {
  const t = stripHtml(titular).trim().replace(/\s+/g, ' ');
  // «Latin Grammy 2026: fecha, horario y nominados» → «Latin Grammy 2026»
  // PERO ««Brillo y elegancia»: los vestidos de la pasarela» → la parte TRAS
  // los dos puntos (el juicio va antes de los dos puntos en las citas).
  const i2p = t.search(/[:\u2013\u2014]/);
  const frente = i2p === -1 ? t : t.slice(0, i2p).trim();
  const atras = i2p === -1 ? '' : t.slice(i2p + 1).trim();
  const frontQuoted = /^["“«]/.test(frente);
  let title = '';
  if (frontQuoted && atras.length >= 18 && atras.length <= 92) title = atras;
  else if (frente.length >= 18 && frente.length <= 80) title = frente;
  else title = t.slice(0, 92).replace(/\s+\S*$/, '');
  // Frase pulita: sin comillas colgantes ni coma final truncada.
  title = title.replace(/^["“«]+|["”»]+$/g, '').replace(/,+\s*$/, '').trim();
  return title;
}

/* ── Clave de dedupe: primeras palabras significativas del título ── */
function claveTitulo(t: string): string {
  return normAccents(t.toLowerCase())
    .replace(/[^a-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w))
    .slice(0, 6)
    .join(' ');
}
function normAccents(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/** Copetilla del evento limpio (el lead ya redactado del artículo). */
function limpiarDesc(lead: string | null, titulo: string, cat: string): string | null {
  if (!lead) return null;
  let d = stripHtml(lead).replace(/\s+/g, ' ').trim();
  // Ruido de menú/nav de portales pegado al inicio de copetes antiguos:
  // «Buscar Secciones Español … "Brillo…"». Se recorta hasta la cita o,
  // si no hay cita, descripción neutra.
  if (/^(buscar|menú|secciones|notificaciones|español|english|entrar|suscríbete)/i.test(d)) {
    const q = d.indexOf('"');
    if (q > 0 && q < d.length - 5) d = d.slice(q).replace(/^["“«]+/, '').trim();
    else d = '';
  }
  if (d.length < 40) d = `Evento de ${cat}: ${titulo}. Consulta los detalles a continuación.`;
  return d.slice(0, 320).replace(/\s+\S*$/, '');
}

/** Palabras clave (patrones ILIKE %..%) para enlazar noticias al evento. */
function keywordsEvento(titulo: string): string[] {
  const words = normAccents(titulo.toLowerCase())
    .replace(/[^a-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 3 && !STOPWORDS.has(w));
  const picks = words.filter((w) => !/^\d+$/.test(w)).slice(0, 2).map((w) => `%${w}%`);
  return picks;
}

/** Escanea las notas recientes y crea/actualiza eventos con portada verificada. */
export async function ejecutarAgenda(opts: { dias?: number } = {}): Promise<AgendaResult> {
  const dias = opts.dias ?? 3;
  const since = new Date(Date.now() - dias * 86400000);
  const now = new Date();

  const res: AgendaResult = { articlesScanned: 0, candidates: 0, created: 0, updated: 0, skippedNoImage: 0, skippedDuplicates: 0, imagesBackfilled: 0, portadasRepetidasCorregidas: 0 };

  // CRÍTICO 2 (portadas distintivas): registro de fotos ya usadas por
  // ANY evento vigente — la nueva foto se elige FUERA de este conjunto.
  const usadas = await portadasUsadas();

  const { data: rowsRaw } = await dbRead()
    .from('ge_articles')
    .select('slug, title, lead, image_url, source_name, source_url, published_at')
    .eq('status', 'published')
    .not('source_url', 'is', null)
    .gte('published_at', since.toISOString())
    .lte('published_at', now.toISOString())
    .order('published_at', { ascending: false })
    .limit(300);
  const rows = (rowsRaw ?? []) as unknown as Array<{
    slug: string; title: string; lead: string | null; image_url: string | null;
    source_name: string | null; source_url: string | null; published_at: string | null;
  }>;
  res.articlesScanned = rows.length;

  // Eventos vigentes: para dedupe por solapamiento de título.
  const { data: evRowsRaw } = await dbRead().from('ge_events').select('id, title, starts_at, slug');
  const evRows = (evRowsRaw ?? []) as unknown as Array<{ id: string; title: string; starts_at: string | null; slug: string }>;
  const evClaves = new Set<string>(evRows.map((e) => claveTitulo(e.title)));

  for (const a of rows) {
    const texto = `${a.title}. ${a.lead ?? ''}`;
    // Listas de planes/guías NO son un evento (la descripción sí ayuda a
    // extraer fecha, pero el titular debe anunciarnos UNA cita concreta).
    if (RE_SKIP_TITULO.test(a.title)) continue;
    let cat: string | null = null;
    for (const c of CATEGORIAS) {
      if (c.rx.test(texto)) { cat = c.cat; break; }
    }
    if (!cat) continue;

    const fecha = parseFecha(texto, now);
    if (!fecha) continue;                       // sin fecha parseable: no anunciable
    res.candidates++;

    const titulo = tituloEvento(a.title);
    const clave = claveTitulo(titulo);
    // Dedupe: ¿ya hay un evento con estas mismas palabras y fecha cercana?
    let dup = false;
    for (const k of evClaves) {
      if (!k || !clave) continue;
      const shared = clave.split(' ').filter((w) => k.includes(w)).length;
      if (shared >= 3 || k === clave) { dup = true; break; }
    }
    if (dup) { res.skippedDuplicates++; continue; }

    // CRÍTICO 1+2: portada VERIFICADA y DISTINTIVA — piscina: og:image de
    // la nota original, portada del artículo y portadas de las notas
    // ligadas al tema; se descartan las ya usadas por otro evento.
    const kws = keywordsEvento(titulo);
    let foto: string | null = null;
    let og: string | null = null;
    if (a.source_url) {
      const page = await fetchPageData(a.source_url);
      og = page.ogImage;
    }
    const ligadas = await imagenesDeArticulosLigados(kws);
    foto = await fotoDistinta([og, a.image_url, ...ligadas], usadas);
    if (!foto) { res.skippedNoImage++; continue; }

    const hora = parseHora(texto);
    let startsAt = fecha;
    if (hora) {
      const [h, mi] = hora.split(':').map((s) => parseInt(s, 10));
      if (fecha.getUTCDate() === now.getUTCDate() && (h < now.getUTCHours())) continue; // evento de hoy ya empezó
      startsAt = new Date(Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth(), fecha.getUTCDate(), h, mi));
    }
    const sede = extraerSede(texto);
    const { city, country } = extraerLugar(texto, sede);
    const descripcion = limpiarDesc(a.lead, titulo, cat);

    // Insert (o refresco si la URL ya estaba — nunca rompe ediciones admin).
    // Cualquier choque (p. ej. slug repetido) NO tumba la corrida: se salta.
    try {
      const db = await dbWrite();
      // ¿Ya existe un evento con esta URL de fuente? → refresco suave.
      const { data: existing } = await db.from('ge_events').select('id').eq('source_url', a.source_url ?? '').limit(1);
      if (existing && existing.length > 0) {
        const cur = existing[0];
        const { data: full } = await db.from('ge_events').select('image_url, starts_at, venue, city, country, description, keywords').eq('id', cur.id).single();
        const patch: Record<string, unknown> = {};
        if (!full?.image_url) patch.image_url = foto;
        if (!full?.starts_at) patch.starts_at = startsAt.toISOString();
        if (!full?.venue && sede) patch.venue = sede;
        if (!full?.city && city) patch.city = city;
        if (!full?.country && country) patch.country = country;
        if (!full?.description && descripcion) patch.description = descripcion;
        if (!full?.keywords && kws.length) patch.keywords = kws;
        if (Object.keys(patch).length > 0) {
          await db.from('ge_events').update(patch as never).eq('id', cur.id);
          res.updated++;
        }
        evClaves.add(clave);
      } else {
        const { error } = await db.from('ge_events').insert({
          slug: a.slug, title: titulo, description: descripcion, starts_at: startsAt.toISOString(),
          country, city, venue: sede, category: cat, source_name: a.source_name, source_url: a.source_url,
          image_url: foto, keywords: kws,
        });
        if (error) throw error;
        res.created++;
        evClaves.add(clave);
      }
    } catch {
      res.skippedDuplicates++;
    }
  }

  // CRÍTICO 2: corrige las portadas REPETIDAS que ya existieran (los
  // eventos más antiguos conservan la foto; a los posteriores se les
  // quita para re-resolverla desde su propia fuente / notas ligadas,
  // excluyendo las usadas). Después, relleno retroactivo de las que
  // quedaron sin portada.
  res.portadasRepetidasCorregidas = await limpiarPortadasRepetidas();
  res.imagesBackfilled = await rellenarImagenesEventos();
  return res;
}

/** Si dos o más eventos comparten la MISMA portada, quita la foto a los
 *  más recientes (deja la del más antiguo) para que re-resuelvan. */
export async function limpiarPortadasRepetidas(): Promise<number> {
  const { data: rowsRaw } = await dbRead().from('ge_events').select('id, image_url').not('image_url', 'is', null).neq('image_url', '').order('created_at', { ascending: true });
  const rows = (rowsRaw ?? []) as unknown as Array<{ id: string; image_url: string | null }>;
  const vistas = new Set<string>();
  const db = await dbWrite();
  let n = 0;
  for (const r of rows) {
    if (!r.image_url) continue;
    const key = r.image_url.split('#')[0];
    if (vistas.has(key)) {
      await db.from('ge_events').update({ image_url: null }).eq('id', r.id);
      n++;
    } else {
      vistas.add(key);
    }
  }
  return n;
}

/** Asegura que TODO evento tenga imagen de portada (los ya existentes):
 *  og:image de su propia fuente y portadas de sus noticias ligadas,
 *  SIEMPRE descartando las fotos ya usadas por otro evento. */
export async function rellenarImagenesEventos(): Promise<number> {
  const usadas = await portadasUsadas();
  const { data: sinFotoRaw } = await dbRead().from('ge_events').select('id, title, source_url, keywords').or('image_url.is.null,image_url.eq.');
  const sinFoto = (sinFotoRaw ?? []) as unknown as Array<{
    id: string; title: string; source_url: string | null; keywords: string[] | null;
  }>;
  const db = await dbWrite();
  let n = 0;
  for (const ev of sinFoto) {
    let og: string | null = null;
    if (ev.source_url) {
      try {
        const page = await fetchPageData(ev.source_url);
        og = page.ogImage;
      } catch { /* fuente caída: seguimos con el respaldo */ }
    }
    const ligadas = await imagenesDeArticulosLigados(ev.keywords ?? []);
    const foto = await fotoDistinta([og, ...ligadas], usadas);
    if (foto) {
      await db.from('ge_events').update({ image_url: foto }).eq('id', ev.id);
      n++;
    }
  }
  return n;
}
