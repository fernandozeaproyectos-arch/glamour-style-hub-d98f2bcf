/**
 * Cron del calendario editorial de Instagram.
 * 1) Rellena el calendario generando y programando posts nuevos (si el auto-publicado está activo).
 * 2) Renderiza en el servidor los posts que aún no tienen imagen 1080×1350.
 * 3) Publica los posts PROGRAMADOS cuyo horario (hora de Ciudad de México) ya llegó.
 */
import { createFileRoute } from "@tanstack/react-router";

/** Genera y programa posts nuevos hasta llenar los próximos slots libres. */
async function fillCalendar(db: Awaited<ReturnType<typeof import("@/lib/instagram/store.server").admin>>) {
  const { nextFreeSlot, stripTags } = await import("@/lib/instagram/store.server");
  const { slotInstant } = await import("@/lib/instagram/types");
  const { composePostForArticle } = await import("@/lib/instagram/compose.server");

  const created: string[] = [];

  const { count: pending } = await db
    .from("instagram_posts")
    .select("id", { count: "exact", head: true })
    .eq("status", "programado");
  const target = 4; // un día completo de contenido siempre listo
  let missing = Math.max(0, target - (pending ?? 0));
  if (!missing) return created;

  const { data: existing } = await db.from("instagram_posts").select("article_id");
  const used = new Set((existing ?? []).map((p) => p.article_id).filter(Boolean) as string[]);

  const { data: articles } = await db
    .from("articles")
    .select("id, slug, title, excerpt, content, category_slug, cover_image_url, source_url")
    .eq("is_published", true)
    .not("cover_image_url", "is", null)
    .order("published_at", { ascending: false })
    .limit(40);

  for (const article of articles ?? []) {
    if (!missing) break;
    if (used.has(article.id) || !article.cover_image_url) continue;

    const free = await nextFreeSlot(db);
    if (!free) break;

    try {
      const result = await composePostForArticle({
        title: article.title,
        excerpt: article.excerpt ?? "",
        bodyPlain: stripTags(article.content ?? ""),
        categorySlug: article.category_slug ?? "",
        coverImageUrl: article.cover_image_url,
        contentHtml: article.content,
        sourceUrl: article.source_url,
      });
      const { data: inserted, error } = await db
        .from("instagram_posts")
        .insert({
          article_id: article.id,
          article_slug: article.slug,
          source_title: article.title,
          image_url: result.imageUrl,
          art_direction: result.artDirection as never,
          design: result.design as never,
          caption: result.caption,
          hashtags: result.hashtags,
          status: "programado",
          scheduled_date: free.date,
          slot: free.slot,
          scheduled_at: slotInstant(free.date, free.slot),
        })
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      used.add(article.id);
      created.push(inserted.id);
      missing--;
    } catch (e) {
      console.error("[instagram-scheduler] generación falló", article.slug, e);
    }
  }
  return created;
}

async function run() {
  const { admin } = await import("@/lib/instagram/store.server");
  const { ensureRendered, publishStoryForPost } = await import("@/lib/instagram/pipeline.server");
  const { publishImageToInstagram } = await import("@/lib/instagram/publish.server");
  const { SLOTS, addDays, mxToday, slotInstant } = await import("@/lib/instagram/types");
  const supabaseAdmin = await admin();

  const { data: settings } = await supabaseAdmin
    .from("instagram_settings")
    .select("auto_publish")
    .eq("id", true)
    .maybeSingle();
  const autoPublish = settings?.auto_publish ?? false;

  const created = autoPublish ? await fillCalendar(supabaseAdmin) : [];

  const nowIso = new Date().toISOString();
  const { data: due } = await supabaseAdmin
    .from("instagram_posts")
    .select("id, caption, hashtags, rendered_image_url, image_url, design, art_direction, source_title")
    .eq("status", "programado")
    .not("scheduled_at", "is", null)
    .lte("scheduled_at", nowIso)
    .order("scheduled_at", { ascending: true })
    .limit(4);

  const published: string[] = [];
  const stories: string[] = [];
  const failed: { id: string; error: string }[] = [];

  for (const post of due ?? []) {
    const caption = [post.caption, (post.hashtags ?? []).join(" ")].filter(Boolean).join("\n\n");
    try {
      const imageUrl = await ensureRendered(supabaseAdmin, post);
      const mediaId = await publishImageToInstagram(imageUrl, caption);
      await supabaseAdmin
        .from("instagram_posts")
        .update({ status: "publicado", instagram_media_id: mediaId, error_message: null })
        .eq("id", post.id);
      published.push(post.id);
      // Historia inmediatamente después: paso independiente, nunca bloquea el feed.
      const storyId = await publishStoryForPost(supabaseAdmin, post);
      if (storyId) stories.push(post.id);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Error desconocido";
      failed.push({ id: post.id, error: message });
      await supabaseAdmin
        .from("instagram_posts")
        .update({ status: "fallido", error_message: message })
        .eq("id", post.id);
    }
  }

  // Alertas de huecos: 4 slots por día, 7 días.
  const from = mxToday();
  const to = addDays(from, 6);
  const { data: scheduled } = await supabaseAdmin
    .from("instagram_posts")
    .select("scheduled_date, slot, status")
    .gte("scheduled_date", from)
    .lte("scheduled_date", to);
  const taken = new Set(
    (scheduled ?? [])
      .filter((r) => r.status !== "fallido")
      .map((r) => `${r.scheduled_date}#${r.slot}`),
  );
  const gaps: string[] = [];
  for (let i = 0; i < 7; i++) {
    const date = addDays(from, i);
    for (const slot of SLOTS) {
      if (new Date(slotInstant(date, slot)).getTime() < Date.now()) continue;
      if (!taken.has(`${date}#${slot}`)) gaps.push(`${date} ${slot}`);
    }
  }

  return {
    autoPublish,
    created,
    published,
    stories,
    failed,
    missingSlots: gaps.length,
    gaps: gaps.slice(0, 28),
    alert: gaps.length ? "Faltan contenidos aprobados para completar el calendario." : null,
  };
}


function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body, null, 2), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function handle() {
  try {
    return json(await run());
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Unknown error" }, 500);
  }
}

export const Route = createFileRoute("/api/public/hooks/instagram-scheduler")({
  server: { handlers: { GET: handle, POST: handle } },
});
