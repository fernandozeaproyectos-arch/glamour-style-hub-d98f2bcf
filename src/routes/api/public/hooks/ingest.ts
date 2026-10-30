import { createFileRoute } from '@tanstack/react-router';
import { runIngestion } from '@/lib/v2/ingest/engine';
import { ejecutarAgenda } from '@/lib/v2/ingest/agenda';
import { ensureLatestMagazine } from '@/lib/v2/revista';

/**
 * Cron de ingesta RSS → redacción → publicación.
 * Llamarlo con: POST/GET /api/public/hooks/ingest con header
 * x-cron-secret: CRON_SECRET (o ?secret=...).
 * Al terminar alimenta la AGENDA con lo captado y garantiza el ciclo
 * quincenal de la revista.
 */
function authorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = req.headers.get('x-cron-secret');
  const url = new URL(req.url);
  return header === secret || url.searchParams.get('secret') === secret;
}

async function handle(req: Request): Promise<Response> {
  if (!authorized(req)) return Response.json({ ok: false, error: 'unauthorized' }, { status: 401 });
  const result = await runIngestion();
  // Agenda: extrae los eventos anunciables de lo que RSS capturó, cada uno
  // con su portada verificada. Tolerante a fallos: la ingesta manda y la
  // agenda reintenta en el próximo cron.
  let agenda: unknown = null;
  try {
    agenda = await ejecutarAgenda({ dias: 3 });
  } catch { /* la agenda reintenta en el próximo cron */ }
  // Ciclo quincenal de la revista: si el número vigente cumple ~13 días,
  // esta llamada genera el nuevo con lo captado. Nunca tumba la ingesta.
  let revista = { ok: false as boolean, edition: 0 as number | null };
  try {
    const mag = await ensureLatestMagazine();
    revista = { ok: !!mag, edition: mag?.edition ?? null };
  } catch { /* la ingesta manda; la revista reintenta en el próximo cron */ }
  return Response.json({ ok: true, ...result, agenda, revista });
}

export const Route = createFileRoute('/api/public/hooks/ingest')({
  server: {
    handlers: {
      GET: ({ request }) => handle(request),
      POST: ({ request }) => handle(request),
    },
  },
});
