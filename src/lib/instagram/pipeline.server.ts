/**
 * Pipeline automático: render en servidor → almacenamiento → publicación en Instagram.
 * Lo usan el cron del calendario y la publicación manual del panel.
 */
import type { DesignSpec } from "./types";

type Admin = Awaited<ReturnType<typeof import("./store.server").admin>>;

/**
 * Devuelve la URL pública del render 1080×1350, generándolo en el servidor
 * si el post todavía no lo tiene.
 */
export async function ensureRendered(
  db: Admin,
  post: { id: string; image_url: string; design: unknown; rendered_image_url: string | null },
): Promise<string> {
  if (post.rendered_image_url) return post.rendered_image_url;

  const { renderPostJpegBase64 } = await import("./render.server");
  const { storeRendered } = await import("./store.server");
  const { renderedPublicUrl } = await import("./publish.server");

  const base64 = await renderPostJpegBase64(post.image_url, post.design as DesignSpec);
  await storeRendered(db, post.id, base64);
  const url = renderedPublicUrl(post.id);
  const { error } = await db
    .from("instagram_posts")
    .update({ rendered_image_url: url })
    .eq("id", post.id);
  if (error) throw new Error(error.message);
  return url;
}
