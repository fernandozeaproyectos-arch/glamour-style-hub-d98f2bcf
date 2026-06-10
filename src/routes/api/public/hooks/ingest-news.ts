import { createFileRoute } from "@tanstack/react-router";
import { runIngestion } from "@/lib/news-ingest.server";

/**
 * Cron endpoint: fetches news from RSS sources, rewrites with AI, generates covers, inserts.
 * Called by pg_cron every hour (configured separately in DB).
 */
export const Route = createFileRoute("/api/public/hooks/ingest-news")({
  server: {
    handlers: {
      POST: async () => {
        try {
          const result = await runIngestion();
          return new Response(JSON.stringify(result), {
            headers: { "Content-Type": "application/json" },
          });
        } catch (e) {
          console.error("Ingestion endpoint error:", e);
          return new Response(
            JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
            { status: 500, headers: { "Content-Type": "application/json" } }
          );
        }
      },
      GET: async () => {
        // Manual trigger via browser/curl
        try {
          const result = await runIngestion();
          return new Response(JSON.stringify(result, null, 2), {
            headers: { "Content-Type": "application/json" },
          });
        } catch (e) {
          return new Response(
            JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
            { status: 500, headers: { "Content-Type": "application/json" } }
          );
        }
      },
    },
  },
});
