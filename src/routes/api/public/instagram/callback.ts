import { createFileRoute } from "@tanstack/react-router";
import { instagramCallback } from "@/lib/v2/instagram/oauth.server";
export const Route = createFileRoute("/api/public/instagram/callback")({
  server: { handlers: { GET: ({ request }) => instagramCallback(request) } },
});
