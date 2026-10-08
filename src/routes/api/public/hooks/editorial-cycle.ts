import { createFileRoute } from "@tanstack/react-router";
import { editorialHook } from "@/lib/editorial/hook.server";

export const Route = createFileRoute("/api/public/hooks/editorial-cycle")({
  server: { handlers: {
    POST: ({ request }) => editorialHook(request, false),
    GET: ({ request }) => editorialHook(request, true),
  } },
});
