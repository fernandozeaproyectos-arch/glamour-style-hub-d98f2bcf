import { createFileRoute } from "@tanstack/react-router";
import { COVER_BUCKET } from "@/lib/covers/policy";
import type { CoverDb } from "@/lib/covers/db.server";
export const Route = createFileRoute("/api/public/covers/$id")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        if (!/^[a-f0-9]{64}$/.test(params.id)) return new Response(null, { status: 404 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const db = supabaseAdmin as unknown as CoverDb;
        const [visibility, record] = await Promise.all([
          db.rpc("cover_is_published", { asset_id: params.id }),
          db.from("cover_assets").select("*").eq("id", params.id).maybeSingle(),
        ]);
        if (visibility.error || record.error)
          return new Response(null, { status: 503, headers: { "Cache-Control": "no-store" } });
        if (!visibility.data || !record.data)
          return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
        const file = await db.storage.from(COVER_BUCKET).download(record.data.storage_path);
        if (file.error || !file.data)
          return new Response(null, { status: 503, headers: { "Cache-Control": "no-store" } });
        return new Response(file.data, {
          headers: {
            "Content-Type": record.data.content_type,
            "Content-Length": String(file.data.size),
            "Cache-Control": "public, max-age=3600, s-maxage=3600",
            ETag: `"${params.id}"`,
            "X-Content-Type-Options": "nosniff",
          },
        });
      },
    },
  },
});
