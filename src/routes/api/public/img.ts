/**
 * Proxy de imágenes same-origin. Evita fallos de CORS al construir el PDF de la
 * revista en el navegador y al leer fotografías de medios externos.
 * Solo sirve respuestas con content-type de imagen.
 */
import { createFileRoute } from "@tanstack/react-router";

const ALLOWED = /^image\/(jpeg|jpg|png|webp|avif|gif)$/i;

export const Route = createFileRoute("/api/public/img")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const target = new URL(request.url).searchParams.get("url");
        if (!target) return new Response("Missing url", { status: 400 });

        let parsed: URL;
        try {
          parsed = new URL(target);
        } catch {
          return new Response("Invalid url", { status: 400 });
        }
        if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
          return new Response("Invalid protocol", { status: 400 });
        }

        try {
          const upstream = await fetch(parsed.toString(), {
            headers: {
              // Algunos medios bloquean peticiones sin user-agent ni referer.
              "user-agent":
                "Mozilla/5.0 (compatible; GlamourYEstiloBot/1.0; +https://glamouryestilo.com)",
              accept: "image/avif,image/webp,image/jpeg,image/png,*/*",
              referer: `${parsed.protocol}//${parsed.host}/`,
            },
          });
          const type = upstream.headers.get("content-type") ?? "";
          if (!upstream.ok || !ALLOWED.test(type.split(";")[0].trim())) {
            return new Response("Not an image", { status: 415 });
          }
          return new Response(upstream.body, {
            headers: {
              "content-type": type,
              "cache-control": "public, max-age=86400, s-maxage=604800",
              "access-control-allow-origin": "*",
            },
          });
        } catch {
          return new Response("Upstream error", { status: 502 });
        }
      },
    },
  },
});
