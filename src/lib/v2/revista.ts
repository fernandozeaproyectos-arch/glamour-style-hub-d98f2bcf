import { dbRead, dbWrite } from '@/lib/v2/db.server';
import type { BodyBlock } from '@/lib/v2/types';

interface MagazineDbRow {
  id: string; edition: number; period_start: string; period_end: string;
  pages: unknown; created_at: string;
}

/* ═══════════════════════════════════════════════════════════════
   REVISTA Glamour & Estilo — edición quincenal (cada 15 días)
   Genera un número inmutable: portada + índice + secciones maq-
   uetadas en columnas SIN espacios vacíos (flujo continuo estilo
   revista impresa) + colofón. Se renderiza en flipbook y en PDF.
   ═══════════════════════════════════════════════════════════════ */

export const PERIODO_DIAS = 15;
const DIA = 86_400_000;

export type MagBlock =
  | { k: 'kicker'; t: string }
  | { k: 'h2'; t: string }
  | { k: 'lead'; t: string }
  | { k: 'p'; t: string }              // si empieza con '◆ ' se muestra como viñeta
  | { k: 'quote'; t: string }
  | { k: 'img'; src: string; alt: string }
  | { k: 'sep' }
  | { k: 'note'; t: string }           // «Viene de la página anterior»
  | { k: 'colofon'; t: string };

export interface MagEntry { kicker: string; title: string; page: number; slug: string }

export interface CoverData {
  kind: 'cover';
  edition: number;
  periodLabel: string;
  featuredImg: string | null;
  featuredKicker: string;
  teasers: string[];   // máx. 3 titulares, apenas visibles
}

export interface ContentsData {
  kind: 'contents';
  edition: number;
  periodLabel: string;
  entries: MagEntry[];
  carta: string;         // carta de la redacción (llena la página)
}

export interface EditorialPage {
  kind: 'editorial';
  blocks: MagBlock[];
}

export type MagPage = CoverData | ContentsData | EditorialPage;

export interface MagazineRow {
  id: string;
  edition: number;
  period_start: string;
  period_end: string;
  created_at: string;
  pages: MagPage[];
}

interface RawArticle {
  id: string;
  slug: string;
  title: string;
  lead: string | null;
  body: unknown;
  image_url: string | null;
  impact: number;
  is_headline: boolean;
  cat_name: string | null;
  created_at: string;
}

interface Selected {
  slug: string;
  title: string;
  kicker: string;
  lead: string | null;
  img: string | null;
  paras: string[];           // cola de trabajo mutable (se va vaciando)
  quote: string | null;
  started: boolean;
}

/** Devuelve el último número si es reciente; si no, genera el siguiente. */
export async function ensureLatestMagazine(): Promise<MagazineRow | null> {
  try {
    const { data: rows } = await dbRead()
      .from('ge_magazines')
      .select('id, edition, period_start, period_end, pages, created_at')
      .order('edition', { ascending: false })
      .limit(1);
    const latest = (rows?.[0] ?? null) as MagazineDbRow | null;
    if (latest) {
      const age = Date.now() - new Date(latest.created_at).getTime();
      // Reutiliza el número vigente hasta ~13 días después de crearse.
      if (age < (PERIODO_DIAS - 2) * DIA) {
        return { ...latest, pages: asPages(latest.pages) } as MagazineRow;
      }
    }
  } catch {
    // Tabla sin migrar o BD sin configurar: buildMagazine lo decidirá.
  }

  try {
    return await buildMagazine();
  } catch {
    return null;
  }
}

function periodLabelOf(start: Date, end: Date): string {
  const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const s = start.getUTCDate();
  const e = end.getUTCDate();
  const sm = MES[start.getUTCMonth()];
  const em = MES[end.getUTCMonth()];
  return start.getUTCMonth() === end.getUTCMonth()
    ? `${s} al ${e} de ${em} de ${end.getUTCFullYear()}`
    : `${s} de ${sm} al ${e} de ${em} de ${end.getUTCFullYear()}`;
}

/** Aplana el cuerpo de la nota a párrafos impresos (viñetas ◆, citas aparte). */
function flatten(a: RawArticle, bodyArr: BodyBlock[]): Selected {
  const paras: string[] = [];
  let quote: string | null = null;
  for (const b of bodyArr) {
    if (b.type === 'p') paras.push(b.text);
    else if (b.type === 'facts' || b.type === 'list') {
      for (const item of b.items) paras.push(`◆ ${item}`);
    } else if (b.type === 'quote' && !quote) quote = b.text;
  }
  if (paras.length === 0 && a.lead) paras.push(a.lead);
  return {
    slug: a.slug,
    title: a.title,
    kicker: (a.cat_name ?? 'Portal').toUpperCase(),
    lead: a.lead,
    img: a.image_url,
    paras,
    quote,
    started: false,
  };
}

/** Corta texto por espacios (sin romper palabras) hasta el cupo dado. */
function cutAt(text: string, max: number): { head: string; tail: string } {
  if (text.length <= max) return { head: text, tail: '' };
  let c = text.lastIndexOf(' ', max);
  if (c < max * 0.6) c = max;
  const head = text.slice(0, c).replace(/[\s,;:…]+$/, '…');
  const tail = text.length > c ? text.slice(c) : '';
  return { head, tail };
}

function asPages(text: string): MagPage[] {
  // Tolerante: si la columna quedó doblemente serializada, re-parse.
  const first: unknown = JSON.parse(text);
  return (typeof first === 'string' ? JSON.parse(first as string) : first) as MagPage[];
}

/** El mismo modelo de costos del maquetador (para balancear al final). */
function blockCost(b: MagBlock): number {
  switch (b.k) {
    case 'p': return b.t.length * 1.05 + 30;
    case 'h2': return Math.min(330, 60 + b.t.length * 1.7);
    case 'lead': return b.t.length * 1.05 + 40;
    case 'quote': return Math.min(720, b.t.length * 1.05 + 80);
    case 'img': return 500;
    case 'note': return 60;
    case 'sep': return 40;
    default: return 0;
  }
}
function pageUsed(blocks: MagBlock[]): number {
  return blocks.reduce((s, b) => s + blockCost(b), 0);
}

async function buildMagazine(): Promise<MagazineRow | null> {
  // 1) Candidatas de la quincena, las mejores primero.
  const since = new Date(Date.now() - PERIODO_DIAS * DIA).toISOString();
  const { data: raws } = await dbRead()
    .from('ge_articles')
    .select('id, slug, title, lead, body, image_url, impact, is_headline, created_at, ge_categories(name)')
    .eq('status', 'published')
    .gte('created_at', since)
    .order('impact', { ascending: false })
    .order('is_headline', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(30);

  const items: RawArticle[] = ((raws ?? []) as unknown as Array<Record<string, unknown>>).map((r) => ({
    ...(r as unknown as RawArticle),
    cat_name: (r.ge_categories as { name?: string } | null)?.name ?? null,
    body: typeof r.body === 'string' ? r.body : JSON.stringify(r.body ?? []),
  }));
  const { count } = await dbRead()
    .from('ge_articles')
    .select('*', { count: 'exact', head: true })
    .eq('status', 'published')
    .gte('created_at', since);
  const totalPeriodo = count ?? 0;

  if (items.length === 0) return null;

  // 2) Sección parcial: porta con cuerpo útil y cuota por sección (máx. 6).
  //    Los candidatos NO se recortan a un número fijo: se abren perezosamente
  //    hasta que la ÚLTIMA página quede llena (> 78 % del cupo) — así el
  //    final de la revista nunca se queda medio vacío.
  const perCat = new Map<string, number>();
  const queue: Selected[] = [];
  let idx = 0;

  const abrirCandidato = (): Selected | null => {
    while (idx < items.length) {
      const r = items[idx++];
      const used = perCat.get(r.cat_name ?? '') ?? 0;
      if (used >= 6) continue;
      let bodyArr: BodyBlock[] = [];
      try { bodyArr = JSON.parse(String(r.body)) as BodyBlock[]; } catch { /* vacío */ }
      const art = flatten(r, bodyArr);
      if (art.paras.length === 0) continue;
      perCat.set(r.cat_name ?? '', used + 1);
      return art;
    }
    return null;
  };

  const primero = abrirCandidato();
  if (primero) queue.push(primero);

  const now = new Date();
  const periodEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const periodStart = new Date(periodEnd.getTime() - (PERIODO_DIAS - 1) * DIA);
  const periodLabel = periodLabelOf(periodStart, periodEnd);

  // 3) Maquetación interior: flujo continuo, páginas SIEMPRE llenas.
  //    Capacidad real medida en la hoja lógica 500×710 (2 col flip, fuentes
  //    de MagSheet): ≈ 3 300 caracteres de texto corrido. El CAP aplica un
  //    colchón; los topes de apertura son mínimos para que CUALQUIER hueco
  //    final se llene con la nota siguiente (una debajo de la otra).
  const CAP = 3_300;           // cupo de caracteres por página interior
  const CONTINUATION = 60;     // coste de «Viene de la página anterior»

  const interiorPages: EditorialPage[] = [];
  const starts: Array<{ art: Selected; page: number }> = [];
  const imgUsed = new Set<string>();
  const featured = queue.find((q) => q.img) ?? queue[0];

  let blocks: MagBlock[] = [];
  let used = 0;
  let holdingSomething = false;
  const cerrarPagina = () => {
    // Sin separadores colgando al final de la página.
    while (blocks.length > 0 && blocks[blocks.length - 1].k === 'sep') blocks.pop();
    interiorPages.push({ kind: 'editorial', blocks });
    blocks = []; used = 0; holdingSomething = false;
  };

  // Flujo de maquetación en un solo nivel: la reposición de notas ocurre
  // DENTRO de la página (no cierra la página mid-build). Página se
  // construye hasta el cupo; la nota siguiente entra «una detrás de
  // otra» y la última página se rellena abriendo más notas de la
  // quincena hasta el 78 % del cupo.

  while (true) {
    if (queue.length === 0) {
      // Página nueva (nada abierto): si la última ya quedó llena,
      // cerramos la edición. Si quedó baja, entra la nota siguiente.
      if (!holdingSomething && interiorPages.length > 0
          && pageUsed(interiorPages[interiorPages.length - 1].blocks) >= CAP * 0.78) break;
      const next = abrirCandidato();
      if (!next) break;
      queue.push(next);
    }

    const art = queue[0];
    const fresh = !art.started;

    if (fresh) {
      const headCost = Math.min(330, 60 + art.title.length * 1.7);
      if (holdingSomething && used + headCost + 200 > CAP) {
        // No cabe abrir nota nueva: cierra la página y sigue en la próxima.
        cerrarPagina();
        continue;
      }
      const blocksBefore = blocks.length;
      const usedBefore = used;
      const imgBefore = imgUsed.has(art.slug);
      const startsBefore = starts.length;
      blocks.push({ k: 'kicker', t: art.kicker });
      blocks.push({ k: 'h2', t: art.title });
      used += headCost;
      if (art.img && !imgUsed.has(art.slug) && used < CAP * 0.55) {
        blocks.push({ k: 'img', src: art.img, alt: art.title });
        used += 500; // ≈ 190 px de foto + márgenes, en una columna
        imgUsed.add(art.slug);
      }
      // Entradilla recortada al hueco que quede (o se omite).
      if (art.lead) {
        const space = CAP - used - 60;
        if (space > 140) {
          const l = cutAt(art.lead.trim(), Math.min(340, space));
          blocks.push({ k: 'lead', t: l.head });
          used += l.head.length * 1.05 + 40;
          if (l.tail) art.paras.unshift(l.tail); // el resto de la entradilla pasa a párrafo
        }
      }
      if (art.quote) {
        const qc = Math.min(720, art.quote.length * 1.05 + 80);
        if (used + qc <= CAP) {
          blocks.push({ k: 'quote', t: art.quote });
          used += qc;
        }
      }
      art.started = true;
      holdingSomething = true;
      starts.push({ art, page: interiorPages.length + 3 });

      // Llena la página con párrafos de esta nota hasta el cupo.
      let added = false;
      while (art.paras.length > 0) {
        const p = art.paras[0];
        const cost = p.length * 1.05 + 30;
        if (used + cost <= CAP) {
          blocks.push({ k: 'p', t: p });
          used += cost;
          art.paras.shift();
          added = true;
          continue;
        }
        const rest = CAP - used - 70;
        if (rest > 140) {
          const { head, tail } = cutAt(p, rest);
          blocks.push({ k: 'p', t: head });
          used += head.length * 1.05;
          const next = tail.trim();
          if (next) art.paras[0] = next;
          else art.paras.shift();
          used = CAP;
          added = true;
        }
        break; // página llena: la nota queda abierta
      }

      // Titular huérfano: solo se devuelve la nota si en la página no
      // quedó NADA más que kicker+h2 (sin entradilla ni cita que la
      // acompañen); con lead/quote visibles la página se mantiene y la
      // nota sigue llena en la siguiente.
      if (!added && blocksBefore > 0 && blocks.length === blocksBefore + 2) {
        blocks.length = blocksBefore;
        used = usedBefore;
        if (!imgBefore) imgUsed.delete(art.slug);
        starts.length = startsBefore;
        art.started = false;
        cerrarPagina();
        continue;
      }
    } else {
      const contCost = CONTINUATION;
      if (used + contCost + 140 > CAP) {
        cerrarPagina();
        continue;
      }
      blocks.push({ k: 'note', t: 'Viene de la página anterior' });
      used += contCost;
      holdingSomething = true;

      // Llena la página con párrafos de la nota continua hasta el cupo.
      while (art.paras.length > 0) {
        const p = art.paras[0];
        const cost = p.length * 1.05 + 30;
        if (used + cost <= CAP) {
          blocks.push({ k: 'p', t: p });
          used += cost;
          art.paras.shift();
          continue;
        }
        const rest = CAP - used - 70;
        if (rest > 140) {
          const { head, tail } = cutAt(p, rest);
          blocks.push({ k: 'p', t: head });
          used += head.length * 1.05;
          const next = tail.trim();
          if (next) art.paras[0] = next;
          else art.paras.shift();
          used = CAP;
        }
        break; // página llena: la nota queda abierta
      }
    }

    // Página llena con nota abierta: se cierra y la nota continúa abajo.
    if (art.paras.length > 0) {
      cerrarPagina();
      continue;
    }

    // Nota consumida por completo.
    queue.shift();
    if (used >= CAP * 0.97) {
      cerrarPagina();
      continue;
    }
    // Hay espacio: la siguiente entra AQUÍ MISMO (según haya cola o haya
    // que reponer de la quincena). El texto corre «uno detrás de otro».
    if (queue.length === 0) {
      const next = abrirCandidato();
      if (next) queue.push(next);
      else break; // agotados los candidatos de la quincena: cierre natural
    }
    blocks.push({ k: 'sep' });
    used += 40;
    continue;
  }

  if (interiorPages.length === 0) return null;

  // Post-pase anti-huecos: ninguna página (salvo la pareja final, que se
  // equilibra aparte) puede cerrar por debajo de ~93 % del cupo cuando la
  // página siguiente abre con la continuación de una nota — esos párrafos
  // se SUBEN (o se recorta el primero) hasta llenar el cupo. Así el texto
  // corre «uno detrás de otro» sin huecos entre notas.
  for (let i = 0; i < interiorPages.length - 2; i++) {
    const pg = interiorPages[i];
    let used = pageUsed(pg.blocks);
    if (used >= CAP * 0.93) continue;
    const nx = interiorPages[i + 1];
    const noteIdx = nx.blocks.findIndex((b) => b.k === 'note');
    if (noteIdx === -1) continue; // la siguiente abre nota nueva: no hay qué subir
    const moved: MagBlock[] = [];
    let guard = 0;
    while (guard++ < 24) {
      const j = noteIdx + 1;
      const b = nx.blocks[j];
      if (!b || b.k !== 'p' || b.t.startsWith('◆ ')) break;
      // Deja SIEMPRE al menos un párrafo corrido en la página siguiente.
      const psRestantes = nx.blocks.filter((x, ix) => ix > noteIdx && x.k === 'p' && !x.t.startsWith('◆ ')).length;
      if (psRestantes <= 1) break;
      const space = CAP * 0.965 - used;
      const cost = b.t.length * 1.05 + 30;
      if (cost <= space) {
        nx.blocks.splice(j, 1);
        moved.push(b);
        used += cost;
        continue;
      }
      const { head, tail } = cutAt(b.t, Math.round((space - 70) / 1.05));
      if (head.length < 150) break;
      if (tail.trim()) nx.blocks[j] = { k: 'p', t: tail.trim() };
      else nx.blocks.splice(j, 1);
      moved.push({ k: 'p', t: head });
      break;
    }
    if (moved.length === 0) continue;
    pg.blocks.push({ k: 'note', t: 'Viene de la página anterior' }, ...moved);
  }

  // Balanceo del final: rellena CUALQUIERA de las dos últimas hojas
  // fusionando la última en la penúltima cuando cabe, o desplazando
  // bloques de texto de la penúltima a la última hasta que ambas
  // queden a un nivel de llenado decente.
  {
    let guard = 0;
    while (interiorPages.length >= 2 && guard++ < 50) {
      const n = interiorPages.length;
      const lp = interiorPages[n - 1];
      const pp = interiorPages[n - 2];
      const uLP = pageUsed(lp.blocks);
      const uPP = pageUsed(pp.blocks);

      if (uLP + uPP <= CAP * 1.02) {
        // La última cabe entera en la penúltima: fusión limpia.
        const moved = lp.blocks.filter((b) => b.k !== 'note' && b.k !== 'colofon');
        interiorPages.pop();
        if (moved.length > 0 && pp.blocks[pp.blocks.length - 1]?.k !== 'sep') pp.blocks.push({ k: 'sep' });
        pp.blocks.push(...moved);
        continue;
      }
      // La última página aloja también el colofón (banda propia ≈ 200
      // unidades bajo las columnas): apunta a ~80 % del CAP en texto.
      if (uLP >= CAP * 0.8 || uPP <= uLP + CAP * 0.12) break; // ya quedan decentes

      // Desplaza bloques de texto del final de la penúltima hacia la última
      // (mínimo un párrafo corrido se queda en la penúltima, tras el kicker).
      let kickAt = -1;
      for (let i = pp.blocks.length - 1; i >= 0; i--) {
        if (pp.blocks[i].k === 'kicker') { kickAt = i; break; }
      }
      const corridos = pp.blocks.filter((b, i) => i > kickAt && b.k === 'p').length;
      let libero = 0;
      const taken: MagBlock[] = [];
      // Doble tope: la última sube hasta ~81 % pero la penúltima
      // NUNCA queda vacía (mínimo ~78 % de su cupo).
      const techoPP = uPP - CAP * 0.78;
      const target = CAP * 0.81 - uLP;
      for (let i = pp.blocks.length - 1; i > kickAt && libero < target; i--) {
        const b = pp.blocks[i];
        if (b.k !== 'p') continue;
        if (corridos - taken.length <= 1) break; // deja al menos uno
        const c = b.t.length * 1.05 + 30;
        if (libero + c > techoPP) break;
        taken.push(b);
        libero += c;
      }
      if (taken.length === 0) break;
      for (const b of taken) {
        const ix = pp.blocks.indexOf(b);
        if (ix >= 0) pp.blocks.splice(ix, 1);
        else break;
      }
      let noteIdx = lp.blocks.findIndex((b) => b.k === 'note');
      if (noteIdx === -1) { lp.blocks.unshift({ k: 'note', t: 'Viene de la página anterior' }); noteIdx = 0; }
      lp.blocks.splice(noteIdx + 1, 0, ...taken);
    }
  }

  // Colofón al pie de la última página: cero espacios vacíos.
  const last = interiorPages[interiorPages.length - 1];
  last.blocks.push({
    k: 'colofon',
    t: `GLAMOUR & ESTILO · EDICIÓN DIGITAL — Recopilación editorial de las mejores notas del portal de la quincena, reelaboradas por nuestra redacción.`,
  });

  // 4) Edición correlativa + carta de la redacción (llena la página de índice).
  const edRows = (await db()`select coalesce(max(edition), 0)::int as n from magazines`) as unknown as Array<{ n: number }>;
  const edition = (edRows[0]?.n ?? 0) + 1;

  const entries: MagEntry[] = starts.map((s) => ({
    kicker: s.art.kicker,
    title: s.art.title,
    page: s.page,
    slug: s.art.slug,
  }));

  const secciones = [...new Set(entries.map((e) => e.kicker.toLowerCase()))].join(', ');
  const carta = `Estas páginas reúnen lo mejor del portal durante la quincena del ${periodLabel}: ${entries.length} historias elegidas de las ${totalPeriodo} publicadas en el mismo periodo. Nuestra portada va para la historia destacada del periodo${featured ? `: «${featured.title}»` : ''}. El resto combina ${secciones} — las notas se reelaboraron en redacción propia y cada una conserva su versión completa en el portal. La revista se publica cada quince días y queda como archivo descargable en PDF.`;

  const cover: CoverData = {
    kind: 'cover',
    edition,
    periodLabel,
    featuredImg: featured?.img ?? null,
    featuredKicker: featured?.kicker ?? 'GLAMOUR',
    teasers: entries.map((e) => e.title).filter((t) => t !== featured?.title).slice(0, 3),
  };
  const contents: ContentsData = { kind: 'contents', edition, periodLabel, entries, carta };

  const pages: MagPage[] = [cover, contents, ...interiorPages];

  // 5) Persistir el número.
  const sql = db();
  const periodStartSql = periodStart.toISOString().slice(0, 10);
  const periodEndSql = periodEnd.toISOString().slice(0, 10);
  const inserted = (await sql`
    insert into magazines (edition, period_start, period_end, pages)
    values (${edition}, ${periodStartSql}, ${periodEndSql}, ${sql.json(pages as never)})
    on conflict (edition) do nothing
    returning id, edition, period_start::text, period_end::text, pages::text, created_at::text`) as unknown as Array<{
    id: string; edition: number; period_start: string; period_end: string; pages: string; created_at: string;
  }>;
  const row = normRows(inserted)[0];
  if (row) return { ...row, pages: asPages(row.pages) };

  // Carrera improbable con otra visita: devolver el que se guardó igual.
  const again = (await db()`
    select id, edition, period_start::text, period_end::text, pages::text, created_at::text
    from magazines where edition = ${edition} limit 1`) as unknown as Array<{
    id: string; edition: number; period_start: string; period_end: string; pages: string; created_at: string;
  }>;
  const row2 = normRows(again)[0];
  return row2 ? { ...row2, pages: asPages(row2.pages) } : null;
}
