import { createFileRoute } from "@tanstack/react-router";
import type { CoverDb } from "@/lib/covers/db.server";
import { COVER_BUCKET } from "@/lib/covers/policy";
export const Route = createFileRoute("/api/public/covers/$id/share.jpg")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        if (!/^[a-f0-9]{64}$/.test(params.id)) return new Response(null, { status: 404 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const db = supabaseAdmin as unknown as CoverDb;
        const visibility = await db.rpc("cover_is_published", { asset_id: params.id });
        if (visibility.error) return new Response(null, { status: 503 });
        if (!visibility.data) return new Response(null, { status: 404 });
        const row = await db
          .from("cover_assets")
          .select("share_path")
          .eq("id", params.id)
          .maybeSingle();
        if (row.error) return new Response(null, { status: 503 });
        if (!row.data?.share_path) return new Response(null, { status: 404 });
        const file = await db.storage.from(COVER_BUCKET).download(row.data.share_path);
        if (file.error || !file.data) return new Response(null, { status: 503 });
        return new Response(file.data, {
          headers: {
            "Content-Type": "image/jpeg",
            "Cache-Control": "public, max-age=3600, s-maxage=3600",
            "X-Content-Type-Options": "nosniff",
          },
        });
      },
    },
  },
});
