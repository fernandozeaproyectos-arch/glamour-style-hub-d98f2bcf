/**
 * Envío programado del boletín semanal (cobertura ya publicada, sin IA).
 */
import { createFileRoute } from "@tanstack/react-router";

async function run() {
  const { runWeeklyNewsletter } = await import("@/lib/newsletter-digest.server");
  return runWeeklyNewsletter();
}

async function respond() {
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
}

export const Route = createFileRoute("/api/public/hooks/newsletter-weekly")({
  server: {
    handlers: {
      POST: respond,
      GET: respond,
    },
  },
});
