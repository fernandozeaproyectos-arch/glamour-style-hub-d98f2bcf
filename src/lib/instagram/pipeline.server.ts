/**
 * Pipeline automático: render en servidor → almacenamiento → publicación en Instagram.
 * Lo usan el cron del calendario y la publicación manual del panel.
 */
import type { ArtDirection, DesignSpec } from "./types";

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

function storyHeadline(post: { source_title: string; design: unknown }): string {
  const design = (post.design ?? {}) as Partial<DesignSpec>;
  const fromDesign = (design.lines ?? [])
    .map((l) => l?.text?.trim())
    .filter(Boolean)
    .join(" ");
  return (fromDesign || post.source_title || "Glamour & Estilo").slice(0, 140);
}

function storyBadge(post: { art_direction: unknown }): string {
  const art = (post.art_direction ?? {}) as Partial<ArtDirection>;
  return (art.category || "GLAMOUR").toString().slice(0, 24);
}

/**
 * Genera y publica la Historia con la vista previa enmarcada del post.
 * Paso independiente: si falla, nunca revierte ni bloquea el post del feed.
 */
export async function publishStoryForPost(
  db: Admin,
  post: {
    id: string;
    source_title: string;
    design: unknown;
    art_direction: unknown;
  },
): Promise<string | null> {
  try {
    const { renderStoryJpegBase64 } = await import("./story.server");
    const { storeStory } = await import("./store.server");
    const { publishStoryToInstagram, storyPublicUrl } = await import("./publish.server");

    const { data: cover, error } = await db.storage
      .from("instagram-posts")
      .download(`posts/${post.id}.jpg`);
    if (error || !cover) throw new Error("No se encontró la portada renderizada del post.");

    const base64 = await renderStoryJpegBase64({
      coverBytes: new Uint8Array(await cover.arrayBuffer()),
      badge: storyBadge(post),
      headline: storyHeadline(post),
    });
    await storeStory(db, post.id, base64);
    return await publishStoryToInstagram(storyPublicUrl(post.id));
  } catch (e) {
    console.error("[instagram] la historia no se pudo publicar", post.id, e);
    return null;
  }
}
