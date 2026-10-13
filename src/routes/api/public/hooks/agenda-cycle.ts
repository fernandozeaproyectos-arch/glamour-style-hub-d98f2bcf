import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/public/hooks/agenda-cycle")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const expected = process.env.EDITORIAL_CRON_SECRET;
        const supplied = request.headers.get("x-editorial-key") ?? "";
        if (!expected)
          return Response.json({ error: "Hook pendiente de configurar" }, { status: 503 });
        const hash = (s: string) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
        const [a, b] = await Promise.all([hash(expected), hash(supplied.slice(0, 1024))]);
        let diff = 0;
        const x = new Uint8Array(a),
          y = new Uint8Array(b);
        for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
        if (diff || supplied.length > 1024)
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        try {
          const { runAgendaCycle } = await import("@/lib/agenda/collector.server");
          return Response.json(await runAgendaCycle(), {
            headers: { "Cache-Control": "no-store" },
          });
        } catch {
          return Response.json(
            { error: "No se completó la actualización de agenda" },
            { status: 500 },
          );
        }
      },
    },
  },
});
