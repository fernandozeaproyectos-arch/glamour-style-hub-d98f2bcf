import { createFileRoute } from "@tanstack/react-router";
import { newsInboxHook } from "@/lib/news-inbox.server";
export const Route = createFileRoute("/api/public/hooks/news-inbox")({
  server: { handlers: { POST: ({ request }) => newsInboxHook(request) } },
});
