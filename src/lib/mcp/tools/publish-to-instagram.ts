import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { runtimeEnv } from "../supabase";

const IG_API = "https://graph.instagram.com/v23.0";

async function igToken() {
  try {
    const { getInstagramToken } = await import("@/lib/instagram/token.server");
    return await getInstagramToken();
  } catch {
    const token = runtimeEnv("IG_ACCESS_TOKEN")?.trim();
    if (!token) {
      throw new ToolError(
        "Instagram no está configurado: falta el secreto IG_ACCESS_TOKEN (formato IGAA...).",
      );
    }
    return token;
  }
}

/**
 * Con "Instagram API with Instagram Login" el id correcto es el que devuelve /me.
 * Se resuelve en caliente para evitar depender de un id copiado del flujo antiguo.
 */
async function igAccountId(token: string) {
  const res = await fetch(
    `${IG_API}/me?fields=id,username&access_token=${encodeURIComponent(token)}`,
  );
  const json = (await res.json().catch(() => ({}))) as {
    id?: string;
    error?: { message?: string };
  };
  if (json.id) return json.id;
  const fallback = runtimeEnv("IG_BUSINESS_ACCOUNT_ID")?.trim();
  if (fallback) return fallback;
  throw new ToolError(
    `No se pudo resolver la cuenta de Instagram: ${json.error?.message ?? `HTTP ${res.status}`}`,
  );
}


async function igPost(path: string, params: Record<string, string>, token: string) {
  const body = new URLSearchParams({ ...params, access_token: token });
  const res = await fetch(`${IG_API}/${path}`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
  });
  const json = (await res.json().catch(() => ({}))) as { id?: string; error?: { message?: string } };
  if (!res.ok || json.error) {
    throw new ToolError(`Instagram API: ${json.error?.message ?? `HTTP ${res.status}`}`);
  }
  return json;
}

export default defineTool({
  name: "publish_to_instagram",
  title: "Publicar en Instagram",
  description:
    "Publica una imagen o reel en la cuenta de Instagram @glamouryestilo.official usando Instagram API with Instagram Login (graph.instagram.com). El pie de foto debe seguir la guía editorial en español.",
  inputSchema: {
    image_url: z
      .string()
      .optional()
      .describe("URL pública https de la imagen (JPEG) para un post de foto."),
    video_url: z.string().optional().describe("URL pública https del video MP4 para publicar como REELS."),
    caption: z.string().describe("Pie de foto en español, elegante, con 1 a 3 hashtags relevantes."),
    media_type: z
      .string()
      .optional()
      .describe("IMAGE (por defecto) o REELS. Usa REELS junto con video_url."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  handler: async ({ image_url, video_url, caption, media_type }, ctx) => {
    if (!ctx.isAuthenticated()) throw new ToolError("No autenticado.");
    const type = (media_type ?? (video_url ? "REELS" : "IMAGE")).toUpperCase();
    if (type === "REELS" && !video_url) throw new ToolError("Para REELS necesitas video_url.");
    if (type === "IMAGE" && !image_url) throw new ToolError("Para IMAGE necesitas image_url.");

    const token = await igToken();
    const accountId = await igAccountId(token);


    const params: Record<string, string> = { caption };
    if (type === "REELS") {
      params.media_type = "REELS";
      params.video_url = video_url!;
    } else {
      params.image_url = image_url!;
    }

    const container = await igPost(`${accountId}/media`, params, token);
    if (!container.id) throw new ToolError("Instagram no devolvió un contenedor de medios.");

    // Todo contenedor (imagen o reel) debe estar FINISHED antes de publicarse;
    // publicar antes devuelve "Media ID is not available".
    for (let i = 0; i < 20; i++) {
      const res = await fetch(
        `${IG_API}/${container.id}?fields=status_code&access_token=${encodeURIComponent(token)}`,
      );
      const status = (await res.json().catch(() => ({}))) as { status_code?: string };
      if (status.status_code === "FINISHED") break;
      if (status.status_code === "ERROR") throw new ToolError("Instagram falló al procesar el medio.");
      await new Promise((r) => setTimeout(r, 3000));
    }


    const published = await igPost(`${accountId}/media_publish`, { creation_id: container.id }, token);
    return {
      content: [
        {
          type: "text",
          text: `Publicado en @glamouryestilo.official (${type}). ID: ${published.id ?? "desconocido"}`,
        },
      ],
      structuredContent: { media_id: published.id, media_type: type },
    };
  },
});
