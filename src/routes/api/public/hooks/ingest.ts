import { EDITORIAL_POLICY_VERSION } from "@/lib/v2/ingest/editorial-priority";
import { createFileRoute } from "@tanstack/react-router";
import { cronAuthorized } from "@/lib/v2/cron-auth.server";
import { officialAgendaInstalled } from "@/lib/v2/agenda/db.server";
import { ejecutarAgenda } from "@/lib/v2/ingest/agenda";
import { runIngestion } from "@/lib/v2/ingest/engine";
import { ensureLatestMagazine } from "@/lib/v2/revista";

/**
 * Cron de ingesta RSS → redacción → publicación.
 * Llamarlo con: POST/GET /api/public/hooks/ingest con header
 * x-cron-secret: CRON_SECRET (o ?secret=...).
 * Al terminar garantiza el ciclo quincenal de la revista.
 * La agenda se actualiza de forma independiente.
 */

async function handle(req: Request): Promise<Response> {
  if (!(await cronAuthorized(req)))
    return Response.json(
      { ok: false, error: "unauthorized" },
      {
        status: 401,
        headers: { "X-GE-Editorial-Policy": EDITORIAL_POLICY_VERSION, "Cache-Control": "no-store" },
      },
    );
  const result = await runIngestion();
  // Before the additive agenda migration, preserve the existing v2 RSS flow.
  // Once installed, only its independent half-hour worker runs the official agenda.
  let agenda: unknown = { mode: "independent" };
  try {
    if (!(await officialAgendaInstalled())) agenda = await ejecutarAgenda({ dias: 3 });
  } catch {
    agenda = { mode: "unavailable" };
  }
  // Ciclo quincenal de la revista: si el número vigente cumple ~13 días,
  // esta llamada genera el nuevo con lo captado. Nunca tumba la ingesta.
  let revista = { ok: false as boolean, edition: 0 as number | null };
  try {
    const mag = await ensureLatestMagazine();
    revista = { ok: !!mag, edition: mag?.edition ?? null };
  } catch {
    /* la ingesta manda; la revista reintenta en el próximo cron */
  }
  return Response.json(
    { ok: true, policyVersion: EDITORIAL_POLICY_VERSION, ...result, agenda, revista },
    { headers: { "X-GE-Editorial-Policy": EDITORIAL_POLICY_VERSION, "Cache-Control": "no-store" } },
  );
}

export const Route = createFileRoute("/api/public/hooks/ingest")({
  server: {
    handlers: {
      GET: ({ request }) => handle(request),
      POST: ({ request }) => handle(request),
    },
  },
});
