/**
 * Cron del calendario editorial de Instagram.
 * Publica los posts PROGRAMADOS cuyo horario (hora de Ciudad de México) ya llegó
 * y reporta los huecos del calendario de los próximos 7 días.
 */
import { createFileRoute } from "@tanstack/react-router";

async function run() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { publishImageToInstagram } = await import("@/lib/instagram/publish.server");
  const { SLOTS, addDays, mxToday, slotInstant } = await import("@/lib/instagram/types");

  const nowIso = new Date().toISOString();
  const { data: due } = await supabaseAdmin
    .from("instagram_posts")
    .select("id, caption, hashtags, rendered_image_url")
    .eq("status", "programado")
    .not("scheduled_at", "is", null)
    .lte("scheduled_at", nowIso)
    .order("scheduled_at", { ascending: true })
    .limit(6);

  const published: string[] = [];
  const failed: { id: string; error: string }[] = [];

  for (const post of due ?? []) {
    if (!post.rendered_image_url) {
      failed.push({ id: post.id, error: "Sin render 1080×1350 aprobado." });
      await supabaseAdmin
        .from("instagram_posts")
        .update({ status: "fallido", error_message: "Sin render 1080×1350 aprobado." })
        .eq("id", post.id);
      continue;
    }
    const caption = [post.caption, (post.hashtags ?? []).join(" ")].filter(Boolean).join("\n\n");
    try {
      const mediaId = await publishImageToInstagram(post.rendered_image_url, caption);
      await supabaseAdmin
        .from("instagram_posts")
        .update({ status: "publicado", instagram_media_id: mediaId, error_message: null })
        .eq("id", post.id);
      published.push(post.id);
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
    published,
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
