/** Legacy endpoint now shares the authenticated, licensed-photo repair pipeline.
 * Never scrape third-party OG images and treat their availability as a reuse license.
 */
import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/api/public/hooks/backfill-covers")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { authorizedCoverCycle } = await import("@/lib/covers/auth.server");
        if (!(await authorizedCoverCycle(request)))
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { repairCovers } = await import("@/lib/covers/repair.server");
          return Response.json(
            await repairCovers(
              supabaseAdmin as unknown as import("@/lib/covers/db.server").CoverDb,
            ),
            { headers: { "Cache-Control": "no-store" } },
          );
        } catch {
          return Response.json(
            { error: "No se completó el mantenimiento de portadas" },
            { status: 500 },
          );
        }
      },
    },
  },
});
