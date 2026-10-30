import { createFileRoute } from '@tanstack/react-router';
import { dbWrite } from '@/lib/v2/db.server';
import type { BodyBlock } from '@/lib/v2/types';
import type { FeedItem } from '@/lib/v2/ingest/rewriter';
import { rewriteItem } from '@/lib/v2/ingest/rewriter';
import { fetchPageData, bodyCharCount } from '@/lib/v2/ingest/engine';

/**
 * Mantenimiento CRÍTICO: ninguna noticia publicada puede quedar sin contenido.
 * Para cada nota publicada con cuerpo vacío / objeto / de un solo bloque:
 *   1) intenta RE-EXTRAER el cuerpo real de su nota original (source_url);
 *   2) si la fuente ya no sirve, sintetiza el cuerpo desde el copete;
 *   3) si no hay material de donde, la baja a BORRADOR (no sale vacía).
 * Protegido por CRON_SECRET. Idempotente.
 */
function authorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = req.headers.get('x-cron-secret');
  const url = new URL(req.url);
  return header === secret || url.searchParams.get('secret') === secret;
}

interface Row {
  id: string;
  slug: string;
  title: string;
  lead: string | null;
  body: unknown;
  source_url: string | null;
}

function isBroken(body: unknown): boolean {
  if (body == null) return true;
  let blocks: unknown = body;
  if (typeof body === 'string') {
    try { blocks = JSON.parse(body); } catch { return true; }
  }
  if (!Array.isArray(blocks)) return true; // objeto suelto = inválido
  return blocks.length < 2;
}

async function handle(req: Request): Promise<Response> {
  if (!authorized(req)) return Response.json({ ok: false, error: 'unauthorized' }, { status: 401 });
  const db = await dbWrite();

  const { data } = await db
    .from('ge_articles')
    .select('id, slug, title, lead, body, source_url')
    .eq('status', 'published')
    .order('created_at', { ascending: false })
    .limit(2000);
  const broken = ((data ?? []) as unknown as Row[]).filter((r) => isBroken(r.body));

  const detalle: string[] = [];
  let reExtraidas = 0;
  let sintetizadas = 0;
  let aBorrador = 0;

  for (const r of broken) {
    // 1) Re-extracción desde la nota original (misma redacción del motor).
    let reparada = false;
    if (r.source_url) {
      const page = await fetchPageData(r.source_url);
      if (page.text) {
        const item: FeedItem = {
          title: r.title,
          content: null,
          link: r.source_url,
          pubDate: new Date(),
          sourceName: '',
          categoryName: '',
          extraText: page.text,
        };
        const draft = rewriteItem(item);
        const cuerpo = draft?.body ?? [];
        const chars = bodyCharCount(cuerpo as Array<{ type: string; text?: string; items?: string[] }>);
        if (cuerpo.length >= 2 && chars >= 300) {
          await db.from('ge_articles').update({ body: cuerpo as never }).eq('id', r.id);
          reExtraidas++;
          reparada = true;
          detalle.push(`${r.slug}: re-extraída de la fuente (${cuerpo.length} bloques, ${chars} caracteres)`);
        }
      }
    }
    if (reparada) continue;

    // 2) Síntesis desde el copete (material editorial ya redactado y limpio).
    const lead = (r.lead ?? '').trim();
    if (lead.length >= 80) {
      const sintesis: BodyBlock[] = [{ type: 'p', text: lead }];
      await db.from('ge_articles').update({ body: sintesis as never }).eq('id', r.id);
      sintetizadas++;
      detalle.push(`${r.slug}: cuerpo sintetizado desde el copete`);
      continue;
    }

    // 3) Sin material: la nota sale de la web (borrador), jamás publicada vacía.
    await db.from('ge_articles').update({ status: 'draft' }).eq('id', r.id);
    aBorrador++;
    detalle.push(`${r.slug}: sin material → borrador`);
  }

  return Response.json({
    ok: true,
    analizadas: broken.length,
    reExtraidas,
    sintetizadas,
    aBorrador,
    detalle: detalle.slice(0, 120),
  });
}

export const Route = createFileRoute('/api/public/hooks/fix-content')({
  server: {
    handlers: {
      GET: ({ request }) => handle(request),
      POST: ({ request }) => handle(request),
    },
  },
});
