import { createFileRoute } from "@tanstack/react-router";
import { cronAuthorized } from "@/lib/v2/cron-auth.server";
import { officialAgendaInstalled } from "@/lib/v2/agenda/db.server";
import { ejecutarAgenda, rellenarImagenesEventos } from "@/lib/v2/ingest/agenda";
import { runAgendaCycle } from "@/lib/v2/agenda/cycle.server";

/**
 * Mantenimiento de la AGENDA (protegido por CRON_SECRET, idempotente):
 * ejecuta la ingesta de eventos desde lo captado por RSS y rellena la
 * portada de cualquier evento que aún no la tenga.
 */

async function handle(req: Request): Promise<Response> {
  if (!(await cronAuthorized(req)))
    return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  try {
    if (!(await officialAgendaInstalled())) {
      const result = await ejecutarAgenda({ dias: 3 });
      const backfill = await rellenarImagenesEventos();
      return Response.json({ ok: true, mode: "legacy-rss", ...result, backfill });
    }
    const result = await runAgendaCycle();
    return Response.json({ ok: result.errors.length === 0, ...result });
  } catch (err) {
    return Response.json({ ok: false, error: String(err) }, { status: 500 });
  }
}

export const Route = createFileRoute("/api/public/hooks/agenda")({
  server: {
    handlers: {
      GET: ({ request }) => handle(request),
      POST: ({ request }) => handle(request),
    },
  },
});
