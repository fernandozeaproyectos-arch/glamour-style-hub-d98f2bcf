import { createFileRoute } from "@tanstack/react-router";
import { prepareVideo } from "@/lib/v2/talent/video.server";
export const Route = createFileRoute("/api/public/modelos-video")({
  server: { handlers: { POST: ({ request }) => prepareVideo(request) } },
});
