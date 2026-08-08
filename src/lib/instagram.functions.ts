import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdmin } from "@/lib/news-utils";
import type { Database, Json } from "@/integrations/supabase/types";
import type { DesignSpec } from "@/lib/instagram/types";
import { LAYOUTS, SLOTS, STATUSES, TEXT_ZONES, INK_COLORS, LINE_SIZES, LINE_STYLES } from "@/lib/instagram/types";

type PostUpdate = Database["public"]["Tables"]["instagram_posts"]["Update"];

const designSchema = z.object({
  layout: z.enum(LAYOUTS.map((l) => l.id) as [string, ...string[]]),
  kicker: z.string().max(60).optional().default(""),
  lines: z
    .array(
      z.object({
        text: z.string().max(60),
        size: z.enum(LINE_SIZES),
        style: z.enum(LINE_STYLES),
        color: z.enum(INK_COLORS).optional().default("white"),
      }),
    )
    .max(5),
  subhead: z.string().max(120).optional().default(""),
  categoryLabel: z.string().max(40).optional().default(""),
  textZone: z.enum(TEXT_ZONES),
  align: z.enum(["left", "center", "right"]),
  accent: z.enum(INK_COLORS),
  overlay: z.enum([
    "none",
    "subtle-bottom",
    "subtle-top",
    "subtle-left",
    "subtle-right",
    "subtle-vignette",
  ]),
  branding: z.object({
    position: z.enum([
      "top-left",
      "top-center",
      "top-right",
      "bottom-left",
      "bottom-center",
      "bottom-right",
    ]),
    showTagline: z.boolean(),
  }),
  crop: z.object({
    focusX: z.number().min(0).max(100),
    focusY: z.number().min(0).max(100),
    zoom: z.number().min(1).max(1.4),
    subject: z
      .object({
        box: z.object({ x: z.number(), y: z.number(), w: z.number(), h: z.number() }),
        faces: z
          .array(z.object({ x: z.number(), y: z.number(), w: z.number(), h: z.number() }))
          .max(6)
          .optional(),
      })
      .optional(),
  }),
  image: z.object({
    brightness: z.number().min(0.6).max(1.4),
    contrast: z.number().min(0.6).max(1.4),
    saturation: z.number().min(0.4).max(1.4),
  }),
});

export const listInstagramCandidates = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { admin } = await import("@/lib/instagram/store.server");
    const db = await admin();
    const { data: posts } = await db.from("instagram_posts").select("article_id");
    const used = new Set((posts ?? []).map((p) => p.article_id).filter(Boolean) as string[]);
    const { data, error } = await db
      .from("articles")
      .select("id, slug, title, excerpt, category_slug, cover_image_url, published_at")
      .eq("is_published", true)
      .not("cover_image_url", "is", null)
      .order("published_at", { ascending: false })
      .limit(60);
    if (error) throw new Error(error.message);
    return {
      items: (data ?? [])
        .filter((a) => !used.has(a.id))
        .map((a) => ({ ...a, hasPost: false }))
        .slice(0, 40),
    };
  });

export const listInstagramPosts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { admin } = await import("@/lib/instagram/store.server");
    const db = await admin();
    const { data, error } = await db
      .from("instagram_posts")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new Error(error.message);
    const { data: settings } = await db
      .from("instagram_settings")
      .select("auto_publish")
      .eq("id", true)
      .maybeSingle();
    return { items: data ?? [], autoPublish: settings?.auto_publish ?? false };
  });

export const generateInstagramPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ article_id: z.string().uuid(), notes: z.string().max(600).optional() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { admin, stripTags } = await import("@/lib/instagram/store.server");
    const { composePostForArticle } = await import("@/lib/instagram/compose.server");
    const db = await admin();

    const { data: article, error } = await db
      .from("articles")
      .select("id, slug, title, excerpt, content, category_slug, cover_image_url, source_url")
      .eq("id", data.article_id)
      .single();
    if (error || !article) throw new Error("Noticia no encontrada.");
    if (!article.cover_image_url) throw new Error("La noticia no tiene fotografía de portada.");

    const { data: recent } = await db
      .from("instagram_posts")
      .select("design")
      .order("created_at", { ascending: false })
      .limit(8);
    const recentHeadlines = (recent ?? []).map((r) => {
      const d = r.design as { layout?: string; lines?: { text: string }[] };
      return `${d?.layout ?? ""}: ${(d?.lines ?? []).map((l) => l.text).join(" / ")}`;
    });

    const result = await composePostForArticle({
      title: article.title,
      excerpt: article.excerpt ?? "",
      bodyPlain: stripTags(article.content ?? ""),
      categorySlug: article.category_slug ?? "",
      coverImageUrl: article.cover_image_url,
      contentHtml: article.content,
      sourceUrl: article.source_url,
      recentHeadlines,
      userNotes: data.notes,
    });

    const { data: inserted, error: insErr } = await db
      .from("instagram_posts")
      .insert({
        article_id: article.id,
        article_slug: article.slug,
        source_title: article.title,
        image_url: result.imageUrl,
        art_direction: result.artDirection as unknown as Json,
        design: result.design as unknown as Json,
        caption: result.caption,
        hashtags: result.hashtags,
        status: "generado",
      })
      .select("*")
      .single();
    if (insErr) throw new Error(insErr.message);
    return { post: inserted };
  });

export const regenerateInstagramPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        mode: z.enum(["full", "headline", "composition"]),
        notes: z.string().max(600).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { admin, stripTags } = await import("@/lib/instagram/store.server");
    const { directArt } = await import("@/lib/instagram/art-director.server");
    const db = await admin();

    const { data: post, error } = await db
      .from("instagram_posts")
      .select("*")
      .eq("id", data.id)
      .single();
    if (error || !post) throw new Error("Post no encontrado.");

    let body = "";
    let excerpt = "";
    let categorySlug = "";
    if (post.article_id) {
      const { data: article } = await db
        .from("articles")
        .select("excerpt, content, category_slug")
        .eq("id", post.article_id)
        .maybeSingle();
      body = stripTags(article?.content ?? "");
      excerpt = article?.excerpt ?? "";
      categorySlug = article?.category_slug ?? "";
    }

    const result = await directArt({
      imageUrl: post.image_url,
      title: post.source_title,
      excerpt,
      bodyPlain: body,
      categorySlug,
      mode: data.mode,
      current: post.design as never,
      userNotes: data.notes,
    });

    // El encuadre por sujeto se conserva siempre: la regeneración solo cambia
    // tipografía/composición, nunca el recorte validado de la persona.
    const prevCrop = (post.design as { crop?: DesignSpec["crop"] } | null)?.crop;
    const design: DesignSpec = prevCrop?.subject
      ? { ...(result.design as DesignSpec), crop: prevCrop }
      : (result.design as DesignSpec);

    const patch: PostUpdate = {
      design: design as unknown as Json,
      art_direction: result.artDirection as unknown as Json,
      rendered_image_url: null,
    };
    if (data.mode === "full") {
      patch.caption = result.caption;
      patch.hashtags = result.hashtags;
    }

    const { data: updated, error: upErr } = await db
      .from("instagram_posts")
      .update(patch)
      .eq("id", data.id)
      .select("*")
      .single();
    if (upErr) throw new Error(upErr.message);
    return { post: updated };
  });

export const updateInstagramPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        design: designSchema.optional(),
        caption: z.string().max(2200).optional(),
        hashtags: z.array(z.string().max(40)).max(15).optional(),
        image_url: z.string().min(4).max(1000).optional(),
        status: z.enum(STATUSES).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { admin } = await import("@/lib/instagram/store.server");
    const db = await admin();
    const patch: PostUpdate = { rendered_image_url: null };
    if (data.design) patch.design = data.design as unknown as Json;
    if (data.caption !== undefined) patch.caption = data.caption;
    if (data.hashtags) patch.hashtags = data.hashtags;
    if (data.image_url) patch.image_url = data.image_url;
    if (data.status) patch.status = data.status;
    const { data: updated, error } = await db
      .from("instagram_posts")
      .update(patch)
      .eq("id", data.id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return { post: updated };
  });

export const setInstagramPostStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ id: z.string().uuid(), status: z.enum(STATUSES) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { admin } = await import("@/lib/instagram/store.server");
    const db = await admin();
    const { data: updated, error } = await db
      .from("instagram_posts")
      .update({ status: data.status, error_message: null })
      .eq("id", data.id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return { post: updated };
  });

export const scheduleInstagramPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        slot: z.enum(SLOTS),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { admin } = await import("@/lib/instagram/store.server");
    const { slotInstant } = await import("@/lib/instagram/types");
    const db = await admin();
    const { data: updated, error } = await db
      .from("instagram_posts")
      .update({
        scheduled_date: data.date,
        slot: data.slot,
        scheduled_at: slotInstant(data.date, data.slot),
        status: "programado",
        error_message: null,
      })
      .eq("id", data.id)
      .select("*")
      .single();
    if (error) {
      if (error.code === "23505" || /duplicate|unique/i.test(error.message)) {
        throw new Error("Ese horario ya tiene un post programado.");
      }
      throw new Error(error.message);
    }
    return { post: updated };
  });

export const unscheduleInstagramPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { admin } = await import("@/lib/instagram/store.server");
    const db = await admin();
    const { data: updated, error } = await db
      .from("instagram_posts")
      .update({ scheduled_date: null, slot: null, scheduled_at: null, status: "aprobado" })
      .eq("id", data.id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return { post: updated };
  });

export const deleteInstagramPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { admin } = await import("@/lib/instagram/store.server");
    const db = await admin();
    const { error } = await db.from("instagram_posts").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const autoQueueInstagramPosts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { admin, nextFreeSlot } = await import("@/lib/instagram/store.server");
    const { slotInstant } = await import("@/lib/instagram/types");
    const db = await admin();
    const { data: approved } = await db
      .from("instagram_posts")
      .select("id")
      .eq("status", "aprobado")
      .is("scheduled_date", null)
      .order("created_at", { ascending: true });

    let assigned = 0;
    for (const post of approved ?? []) {
      const free = await nextFreeSlot(db);
      if (!free) break;
      const { error } = await db
        .from("instagram_posts")
        .update({
          scheduled_date: free.date,
          slot: free.slot,
          scheduled_at: slotInstant(free.date, free.slot),
          status: "programado",
        })
        .eq("id", post.id);
      if (!error) assigned++;
    }
    return { assigned };
  });

export const setInstagramAutoPublish = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ enabled: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { admin } = await import("@/lib/instagram/store.server");
    const db = await admin();
    const { error } = await db
      .from("instagram_settings")
      .upsert({ id: true, auto_publish: data.enabled, updated_at: new Date().toISOString() });
    if (error) throw new Error(error.message);
    return { ok: true as const, enabled: data.enabled };
  });

/** Devuelve la fotografía como data URL para poder renderizarla en canvas sin CORS. */
export const fetchInstagramImage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ url: z.string().min(4).max(1200) }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const url = data.url.startsWith("/") ? `https://glamouryestilo.com${data.url}` : data.url;
    const res = await fetch(url, { headers: { "user-agent": "GlamourEstiloBot/1.0" } });
    if (!res.ok) throw new Error(`No se pudo descargar la fotografía (HTTP ${res.status}).`);
    const buf = new Uint8Array(await res.arrayBuffer());
    let binary = "";
    for (let i = 0; i < buf.length; i += 8192) {
      binary += String.fromCharCode(...buf.subarray(i, i + 8192));
    }
    const type = res.headers.get("content-type")?.split(";")[0] || "image/jpeg";
    return { dataUrl: `data:${type};base64,${btoa(binary)}` };
  });

/** Guarda el render 1080×1350 producido en el navegador. */
export const saveRenderedInstagramPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({ id: z.string().uuid(), base64: z.string().min(100).max(20_000_000) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { admin, storeRendered } = await import("@/lib/instagram/store.server");
    const { renderedPublicUrl } = await import("@/lib/instagram/publish.server");
    const db = await admin();
    await storeRendered(db, data.id, data.base64);
    const url = renderedPublicUrl(data.id);
    const { error } = await db
      .from("instagram_posts")
      .update({ rendered_image_url: url })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { url };
  });

export const publishInstagramPostNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { admin } = await import("@/lib/instagram/store.server");
    const { publishImageToInstagram } = await import("@/lib/instagram/publish.server");
    const { ensureRendered, publishStoryForPost } = await import("@/lib/instagram/pipeline.server");
    const db = await admin();
    const { data: post, error } = await db
      .from("instagram_posts")
      .select("*")
      .eq("id", data.id)
      .single();
    if (error || !post) throw new Error("Post no encontrado.");
    const caption = [post.caption, (post.hashtags ?? []).join(" ")].filter(Boolean).join("\n\n");
    try {
      const imageUrl = await ensureRendered(db, post);
      const mediaId = await publishImageToInstagram(imageUrl, caption);
      await db
        .from("instagram_posts")
        .update({ status: "publicado", instagram_media_id: mediaId, error_message: null })
        .eq("id", post.id);
      // Historia inmediatamente después; si falla no revierte el post del feed.
      const storyId = await publishStoryForPost(db, post);
      return { ok: true as const, mediaId, story: Boolean(storyId) };
    } catch (e) {
      const message = e instanceof Error ? e.message : "Error desconocido";
      await db
        .from("instagram_posts")
        .update({ status: "fallido", error_message: message })
        .eq("id", post.id);
      throw new Error(message);
    }
  });
