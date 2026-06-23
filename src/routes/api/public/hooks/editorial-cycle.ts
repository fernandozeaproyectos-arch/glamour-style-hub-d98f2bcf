/**
 * Endpoint cron del nuevo ciclo editorial híbrido.
 * Reemplaza al antiguo ingest-news.
 */
import { createFileRoute } from "@tanstack/react-router";

async function run() {
  const { runEditorialCycle } = await import("@/lib/editorial/orchestrator.server");
  return runEditorialCycle();
}

export const Route = createFileRoute("/api/public/hooks/editorial-cycle")({
  server: {
    handlers: {
      POST: async () => {
        try {
          const result = await run();
          return new Response(JSON.stringify(result), {
            headers: { "Content-Type": "application/json" },
          });
        } catch (e) {
          return new Response(
            JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
            { status: 500, headers: { "Content-Type": "application/json" } },
          );
        }
      },
      GET: async () => {
        try {
          const result = await run();
          return new Response(JSON.stringify(result, null, 2), {
            headers: { "Content-Type": "application/json" },
          });
        } catch (e) {
          return new Response(
            JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
            { status: 500, headers: { "Content-Type": "application/json" } },
          );
        }
      },
    },
  },
});
