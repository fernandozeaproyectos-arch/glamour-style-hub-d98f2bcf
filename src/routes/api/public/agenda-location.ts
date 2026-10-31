import { createFileRoute } from "@tanstack/react-router";
import { areaFromRequest } from "@/lib/v2/agenda/location.server";
export const Route = createFileRoute("/api/public/agenda-location")({
  server: {
    handlers: {
      GET: ({ request }) => {
        const area = areaFromRequest(request);
        return Response.json(
          {
            detected: Boolean(area),
            country: area?.country || null,
            city: area?.city || null,
            precision: area?.city ? "city-approximate" : area ? "country" : "unavailable",
          },
          { headers: { "Cache-Control": "private, no-store", "CDN-Cache-Control": "no-store" } },
        );
      },
    },
  },
});
