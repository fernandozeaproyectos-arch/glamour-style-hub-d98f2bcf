/**
 * Sirve públicamente el render 1080×1350 de un post editorial de Instagram.
 * El bucket es privado; Instagram necesita una URL pública sin token.
 */
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/ig/$id.jpg")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const id = decodeURIComponent(params["id.jpg"]).replace(/\.jpe?g$/i, "");
        if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin.storage
          .from("instagram-posts")
          .download(`posts/${id}.jpg`);
        if (error || !data) return new Response("Not found", { status: 404 });

        return new Response(await data.arrayBuffer(), {
          headers: {
            "Content-Type": "image/jpeg",
            "Cache-Control": "public, max-age=300, s-maxage=300",
          },
        });
      },
    },
  },
});
