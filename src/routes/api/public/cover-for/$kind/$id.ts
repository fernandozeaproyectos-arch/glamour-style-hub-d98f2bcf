import { createFileRoute } from "@tanstack/react-router";
import type { CoverDb } from "@/lib/covers/db.server";
export const Route = createFileRoute("/api/public/cover-for/$kind/$id")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        if (!["article", "agenda"].includes(params.kind) || !/^[a-f0-9-]{36}$/.test(params.id))
          return new Response(null, { status: 404 });
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const db = supabaseAdmin as unknown as CoverDb;
          let raw: string | null = null;
          if (params.kind === "article") {
            const result = await db
              .from("articles")
              .select("cover_image_url")
              .eq("id", params.id)
              .eq("is_published", true)
              .maybeSingle();
            if (result.error) return new Response(null, { status: 503 });
            raw = result.data?.cover_image_url ?? null;
          } else {
            const result = await db
              .from("agenda_events")
              .select("image_url,venue_id")
              .eq("id", params.id)
              .eq("is_published", true)
              .maybeSingle();
            if (result.error) return new Response(null, { status: 503 });
            if (result.data) {
              const venue = await db
                .from("agenda_venues")
                .select("id")
                .eq("id", result.data.venue_id)
                .eq("is_verified", true)
                .maybeSingle();
              if (venue.error) return new Response(null, { status: 503 });
              if (venue.data) raw = result.data.image_url;
            }
          }
          if (!raw)
            return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
          const { serveCover } = await import("@/lib/covers/serve.server");
          return await serveCover(db, raw);
        } catch {
          return new Response(null, { status: 502, headers: { "Cache-Control": "no-store" } });
        }
      },
    },
  },
});
