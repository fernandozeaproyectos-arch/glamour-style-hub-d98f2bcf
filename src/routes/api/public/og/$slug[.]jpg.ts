/**
 * Proxy de miniatura Open Graph.
 *
 * Facebook / WhatsApp / Twitter / LinkedIn / Telegram cachean por URL y
 * validan mucho mejor imágenes servidas desde el mismo host que la página
 * que se comparte, sin querystrings con tokens (los signed URLs de Supabase
 * llevan `?token=...` que a veces se rechaza o rompe el crawler).
 *
 * `/api/public/og/<slug>.jpg` resuelve la portada real del artículo
 * (o de la personalidad si no encuentra artículo) y la sirve como imagen
 * binaria con cache agresivo.
 */
import { createFileRoute } from "@tanstack/react-router";

// Fallback corporativo si absolutamente nada más funciona.
const DEFAULT_IMAGE =
  "https://storage.googleapis.com/gpt-engineer-file-uploads/b3Z8moyjIvOo6jtHPVmhPjrJ5sm1/social-images/social-1779997664077-WhatsApp_Image_2026-05-27_at_12.48.08_AM.webp";

async function resolveImageUrl(slugRaw: string): Promise<string> {
  const slug = decodeURIComponent(slugRaw).replace(/\.jpe?g$/i, "");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  // 1) Artículo
  const { data: article } = await supabaseAdmin
    .from("articles")
    .select("cover_image_url")
    .eq("slug", slug)
    .maybeSingle();
  if (article?.cover_image_url) return article.cover_image_url;

  // 2) Personalidad
  const { data: person } = await supabaseAdmin
    .from("personalities")
    .select("cover_image_url")
    .eq("slug", slug)
    .maybeSingle();
  if (person?.cover_image_url) return person.cover_image_url;

  return DEFAULT_IMAGE;
}

async function fetchAsResponse(url: string): Promise<Response> {
  const upstream = await fetch(url, {
    // Los signed URLs de Supabase no requieren cabeceras, pero algunos CDNs
    // rechazan UAs vacíos.
    headers: { "user-agent": "GlamouryEstiloOGProxy/1.0" },
  });
  if (!upstream.ok || !upstream.body) {
    // Último recurso — siempre devolver ALGO válido.
    const fb = await fetch(DEFAULT_IMAGE);
    return new Response(fb.body, {
      status: 200,
      headers: {
        "content-type": fb.headers.get("content-type") ?? "image/jpeg",
        "cache-control": "public, max-age=300",
      },
    });
  }
  const contentType = upstream.headers.get("content-type") ?? "image/jpeg";
  return new Response(upstream.body, {
    status: 200,
    headers: {
      "content-type": contentType,
      // 1 día de cache pero permitimos revalidación para portadas editadas.
      "cache-control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
    },
  });
}

export const Route = createFileRoute("/api/public/og/$slug.jpg")({
  server: {
    handlers: {
      GET: async ({ params }: { params: Record<string, string> }) => {
        const slug = params.slug ?? params["slug.jpg"] ?? "";
        try {
          const url = await resolveImageUrl(slug);
          return await fetchAsResponse(url);
        } catch {
          return await fetchAsResponse(DEFAULT_IMAGE);
        }
      },
    },
  },
});
