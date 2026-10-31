import { createFileRoute } from "@tanstack/react-router";
import { connectInstagram } from "@/lib/v2/instagram/oauth.server";
export const Route = createFileRoute("/api/public/instagram/connect")({
  server: { handlers: { GET: () => connectInstagram() } },
});
