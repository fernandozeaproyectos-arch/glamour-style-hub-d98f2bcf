import { createFileRoute } from "@tanstack/react-router";
import { cronAuthorized } from "@/lib/v2/cron-auth.server";
async function handle(request: Request) {
  if (!(await cronAuthorized(request)))
    return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  try {
    const { runInstagramCycle } = await import("@/lib/v2/instagram/cycle.server");
    return Response.json({ ok: true, ...(await runInstagramCycle()) });
  } catch (e) {
    return Response.json(
      { ok: false, error: e instanceof Error ? e.message : "Error de Instagram" },
      { status: 500 },
    );
  }
}
export const Route = createFileRoute("/api/public/hooks/instagram")({
  server: { handlers: { POST: ({ request }) => handle(request) } },
});
