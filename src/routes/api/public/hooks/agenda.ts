import { createFileRoute } from "@tanstack/react-router";
import { cronAuthorized } from "@/lib/v2/cron-auth.server";
import { officialAgendaInstalled } from "@/lib/v2/agenda/db.server";
import { ejecutarAgenda, rellenarImagenesEventos } from "@/lib/v2/ingest/agenda";
import { runAgendaCycle } from "@/lib/v2/agenda/cycle.server";

function response(data: unknown, status = 200): Response {
  return Response.json(data, {
    status,
    headers: { "x-agenda-runtime": "2026-11-02.1", "cache-control": "no-store" },
  });
}

/**
 * Mantenimiento de la AGENDA (protegido por CRON_SECRET, idempotente):
 * ejecuta la ingesta de eventos desde lo captado por RSS y rellena la
 * portada de cualquier evento que aún no la tenga.
 */

async function handle(req: Request): Promise<Response> {
  if (!(await cronAuthorized(req))) return response({ ok: false, error: "unauthorized" }, 401);
  try {
    if (!(await officialAgendaInstalled())) {
      const result = await ejecutarAgenda({ dias: 3 });
      const backfill = await rellenarImagenesEventos();
      return response({ ok: true, mode: "legacy-rss", ...result, backfill });
    }
    const result = await runAgendaCycle();
    return response({ ok: result.errors.length === 0, ...result });
  } catch (err) {
    return response({ ok: false, error: String(err) }, 500);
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
