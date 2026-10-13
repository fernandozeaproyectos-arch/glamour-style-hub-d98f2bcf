import { createFileRoute } from "@tanstack/react-router";
import { editorialHook } from "@/lib/editorial/hook.server";

/** Compatibility for older cron jobs. Uses exactly the same policy and authentication. */
export const Route = createFileRoute("/api/public/hooks/ingest-news")({
  server: { handlers: {
    POST: ({ request }) => editorialHook(request, false),
    GET: ({ request }) => editorialHook(request, true),
  } },
});
