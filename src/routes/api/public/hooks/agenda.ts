import { createFileRoute } from '@tanstack/react-router';
import { ejecutarAgenda, rellenarImagenesEventos } from '@/lib/v2/ingest/agenda';

/**
 * Mantenimiento de la AGENDA (protegido por CRON_SECRET, idempotente):
 * ejecuta la ingesta de eventos desde lo captado por RSS y rellena la
 * portada de cualquier evento que aún no la tenga.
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
  try {
    const result = await ejecutarAgenda({ dias: 3 });
    const backfill = await rellenarImagenesEventos();
    return Response.json({ ok: true, ...result, backfill });
  } catch (err) {
    return Response.json({ ok: false, error: String(err) }, { status: 500 });
  }
}

export const Route = createFileRoute('/api/public/hooks/agenda')({
  server: {
    handlers: {
      GET: ({ request }) => handle(request),
      POST: ({ request }) => handle(request),
    },
  },
});
