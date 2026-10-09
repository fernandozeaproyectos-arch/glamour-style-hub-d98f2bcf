import { createFileRoute } from "@tanstack/react-router";
import { editorialCoverResponse } from "@/lib/editorial/cover.server";

export const Route = createFileRoute("/api/public/editorial-cover")({
  server: { handlers: { GET: ({ request }) => editorialCoverResponse(request) } },
});
