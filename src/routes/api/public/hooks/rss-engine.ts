import { createFileRoute } from "@tanstack/react-router";
import { authorizedCoverCycle } from "@/lib/covers/auth.server";

export const Route = createFileRoute("/api/public/hooks/rss-engine")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!(await authorizedCoverCycle(request)))
          return Response.json({ error: "Unauthorized" }, { status: 401 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { runRssEngine } = await import("@/lib/rss-engine/engine.server");
        try {
          return Response.json(await runRssEngine(supabaseAdmin), { headers: { "Cache-Control": "no-store" } });
        } catch (e) {
          return Response.json({ error: e instanceof Error ? e.message : "rss engine failed" }, { status: 500 });
        }
      },
    },
  },
});
