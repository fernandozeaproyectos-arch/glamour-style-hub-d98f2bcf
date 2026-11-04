import { createFileRoute } from "@tanstack/react-router";
import { submitApplication } from "@/lib/v2/talent/server";
export const Route = createFileRoute("/api/public/modelos")({
  server: { handlers: { POST: ({ request }) => submitApplication(request) } },
});
