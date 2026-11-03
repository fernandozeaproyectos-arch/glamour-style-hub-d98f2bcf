import { socialDb, instagramConfig, saveInstagramConfig } from "./db.server";
import { INSTAGRAM_USERNAME, instagramCaption } from "./caption";
import { meta, tokenRequest, MetaRejected } from "./meta.server";
import { photoBytes, renderInstagramCard } from "./render.server";

import type { Delivery, InstagramJob, MetaResult } from "./types";
export async function runInstagramCycle() {
  const config = await instagramConfig();
  if (config.instagram_enabled !== "true")
    return { paused: true, reason: "Instagram no está activado" };
  if (!config.instagram_access_token || config.instagram_username !== INSTAGRAM_USERNAME)
    throw new Error("Conecta la cuenta autorizada desde Administración → Instagram");
  const stories = config.instagram_stories !== "false";
  const db = await socialDb(),
    runId = crypto.randomUUID();
  const claim = await db.rpc("ge_claim_instagram_edition", { p_run_id: runId });
  if (claim.error) throw new Error("No se pudo reservar la edición de Instagram");
  if (!claim.data)
    return {
      skipped: true,
      reason: "Todavía no corresponde otra edición o ya hay una ejecución en curso",
    };
  const now = Date.now();
  let job: InstagramJob | null = null;
  async function save(values: Partial<InstagramJob>) {
    if (!job) throw new Error("No hay entrega reservada");
    const { error } = await db
      .from("ge_instagram_jobs")
      .update({ ...values, updated_at: new Date().toISOString() })
      .eq("id", job.id);
    if (error)
      throw new Error(
        "No se pudo guardar el estado de entrega; no se repetirá la publicación a ciegas",
      );
    Object.assign(job, values);
  }
  try {
    let token = config.instagram_access_token;
    if (
      !config.instagram_expires_at ||
      Date.parse(config.instagram_expires_at) < Date.now() + 7 * 86400000
    ) {
      const refreshed = await tokenRequest(
        "https://graph.instagram.com/refresh_access_token?" +
          new URLSearchParams({ grant_type: "ig_refresh_token", access_token: token }),
      );
      token = refreshed.access_token;
      await saveInstagramConfig({
        instagram_access_token: token,
        instagram_expires_at: new Date(
          Date.now() + Number(refreshed.expires_in) * 1000,
        ).toISOString(),
      });
    }
    // Reconcile uncertain deliveries without blocking later news or resending a publish request.
    const uncertain = await db
      .from("ge_instagram_jobs")
      .select("*")
      .eq("account_username", INSTAGRAM_USERNAME)
      .eq("status", "uncertain")
      .order("created_at")
      .limit(3);
    if (uncertain.error) throw new Error("No se pudieron consultar las entregas inciertas");
    for (const row of (uncertain.data || []) as InstagramJob[]) {
      let changed = false;
      for (const key of ["feed_state", "story_state"] as const) {
        const state = row[key];
        if (!state.publishing || !state.container) continue;
        try {
          const check = await meta(`${state.container}?fields=status_code`, token);
          if (check.status_code === "PUBLISHED") {
            state.published = true;
            state.publishing = false;
            changed = true;
          }
        } catch {
          /* Keep the result uncertain; another article may still be eligible. */
        }
      }
      if (changed) {
        const status =
          row.feed_state.published && (!stories || row.story_state.published)
            ? "published"
            : row.feed_state.publishing || row.story_state.publishing
              ? "uncertain"
              : "partial";
        const updated = await db
          .from("ge_instagram_jobs")
          .update({
            feed_state: row.feed_state,
            story_state: row.story_state,
            status,
            last_error: null,
            updated_at: new Date().toISOString(),
          })
          .eq("id", row.id);
        if (updated.error) throw new Error("No se pudo guardar la conciliación de Instagram");
      }
    }
    const pending = await db
      .from("ge_instagram_jobs")
      .select("*")
      .eq("account_username", INSTAGRAM_USERNAME)
      .in("status", ["pending", "partial"])
      .order("created_at")
      .limit(1)
      .maybeSingle();
    if (pending.error) throw new Error("No se pudo consultar la cola de Instagram");
    job = pending.data as InstagramJob | null;
    if (!job) {
      const articles = await db
        .from("ge_articles")
        .select("id,title,lead,slug,image_url,category_id,ge_categories(slug)")
        .eq("status", "published")
        .lte("published_at", new Date().toISOString())
        .gte("published_at", new Date(Date.now() - 72 * 3600000).toISOString())
        .not("image_url", "is", null)
        .order("published_at", { ascending: false })
        .limit(30);
      if (articles.error) throw new Error("No se pudieron consultar las noticias publicadas");
      for (const article of articles.data || []) {
        const exists = await db
          .from("ge_instagram_jobs")
          .select("id")
          .eq("article_id", article.id)
          .eq("account_username", INSTAGRAM_USERNAME)
          .maybeSingle();
        if (exists.error)
          throw new Error("No se pudo comprobar si la noticia ya salió en Instagram");
        if (exists.data) continue;
        const caption = instagramCaption(
          article,
          (Array.isArray(article.ge_categories)
            ? article.ge_categories[0]?.slug
            : (article.ge_categories as { slug?: string } | null)?.slug) || "",
        );
        const created = await db
          .from("ge_instagram_jobs")
          .insert({
            article_id: article.id,
            account_username: INSTAGRAM_USERNAME,
            article_snapshot: article,
            caption,
          })
          .select("*")
          .single();
        if (created.error) throw new Error("No se pudo registrar la edición de Instagram");
        job = created.data as InstagramJob;
        break;
      }
    }
    if (!job) return { created: 0, reason: "No hay noticias nuevas pendientes para Instagram" };
    if (!job.article_id) {
      await save({
        status: "review",
        last_error: "La noticia fue eliminada; no se publicará su copia en Instagram",
      });
      return { created: 0, reason: "Noticia eliminada" };
    }
    const current = await db
      .from("ge_articles")
      .select("id")
      .eq("id", job.article_id)
      .eq("status", "published")
      .lte("published_at", new Date().toISOString())
      .maybeSingle();
    if (current.error) throw new Error("No se pudo comprobar que la noticia siga publicada");
    if (!current.data) {
      await save({ status: "review", last_error: "La noticia ya no está publicada" });
      return { created: 0, reason: "Noticia retirada" };
    }
    const storage = db.storage.from("ge-instagram-assets");
    if (!job.asset_feed || (stories && !job.asset_story)) {
      const source = await photoBytes(job.article_snapshot.image_url);
      for (const kind of ["feed", "story"] as const) {
        if (kind === "story" && !stories) continue;
        if (job[kind === "feed" ? "asset_feed" : "asset_story"]) continue;
        const bytes = await renderInstagramCard(source, job.article_snapshot.title, kind),
          path = `${job.id}/${kind}.jpg`;
        const { error } = await storage.upload(path, bytes, {
          contentType: "image/jpeg",
          upsert: true,
          cacheControl: "604800",
        });
        if (error) throw new Error("No se pudo guardar la imagen de Instagram");
        await save({ ["asset_" + kind]: path });
      }
    }
    const kinds: Array<"feed" | "story"> = stories ? ["feed", "story"] : ["feed"];
    async function prepare(kind: "feed" | "story"): Promise<Delivery> {
      const key = kind === "feed" ? "feed_state" : "story_state",
        state: Delivery = { ...job![key] };
      if (state.published) return state;
      if (!state.container) {
        const asset = await storage.createSignedUrl(
          job![kind === "feed" ? "asset_feed" : "asset_story"]!,
          604800,
        );
        if (asset.error) throw new Error("No se pudo preparar la imagen para Instagram");
        const result = await meta(`${config.instagram_user_id}/media`, token, {
          image_url: asset.data.signedUrl,
          ...(kind === "story" ? { media_type: "STORIES" } : { caption: job!.caption }),
        });
        if (!/^\d+$/.test(String(result.id)))
          throw new Error("Instagram no devolvió un contenedor válido");
        state.container = String(result.id);
        await save({ [key]: state });
      }
      let ready = false;
      for (let poll = 0; poll < 8; poll++) {
        const result = await meta(`${state.container}?fields=status_code`, token);
        if (result.status_code === "PUBLISHED") {
          state.published = true;
          await save({ [key]: state });
          break;
        }
        if (["ERROR", "EXPIRED"].includes(result.status_code || ""))
          throw new Error(`Instagram marcó la imagen como ${result.status_code}`);
        if (state.publishing)
          throw new Error(
            "Publicación pendiente de conciliación: no se repetirá una solicitud cuyo resultado es incierto",
          );
        if (result.status_code === "FINISHED") {
          ready = true;
          break;
        }
        if (Date.now() - now > 170000) break;
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }
      if (state.published) return state;
      if (!ready)
        throw new Error(
          "Instagram todavía está procesando la imagen; se conservará el contenedor para la próxima revisión",
        );
      return state;
    }
    // Complete both preparations before publishing either destination. Always settle
    // both operations before releasing the edition lease, including partial failures.
    const prepared = await Promise.allSettled(kinds.map(prepare));
    const preparationError = prepared.find((r) => r.status === "rejected");
    if (preparationError?.status === "rejected") throw preparationError.reason;
    async function publish(kind: "feed" | "story", state: Delivery) {
      if (state.published) return;
      const key = kind === "feed" ? "feed_state" : "story_state";
      state.publishing = true;
      await save({ [key]: state, status: "uncertain" });
      let published: MetaResult;
      try {
        published = await meta(`${config.instagram_user_id}/media_publish`, token, {
          creation_id: state.container!,
        });
      } catch (error) {
        if (error instanceof MetaRejected) {
          state.publishing = false;
          await save({ [key]: state, status: "partial" });
        }
        throw error;
      }
      if (!/^\d+$/.test(String(published.id)))
        throw new Error("Resultado de publicación incierto; requiere conciliación");
      state.media = String(published.id);
      state.published = true;
      state.publishing = false;
      await save({ [key]: state, status: "partial" });
      if (kind === "feed") {
        try {
          const details = await meta(`${state.media}?fields=permalink`, token);
          state.permalink = details.permalink;
          await save({ [key]: state });
        } catch {
          /* Publishing was confirmed; a permalink lookup must never cause a duplicate. */
        }
      }
    }
    const published = await Promise.allSettled(
      kinds.map((kind, index) =>
        publish(kind, (prepared[index] as PromiseFulfilledResult<Delivery>).value),
      ),
    );
    const publicationError = published.find((r) => r.status === "rejected");
    if (publicationError?.status === "rejected") throw publicationError.reason;
    await save({ status: "published", last_error: null });
    return { created: 1, articleId: job.article_id, feed: job.feed_state, story: job.story_state };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error de publicación en Instagram";
    if (job) {
      const uncertain = job.feed_state?.publishing || job.story_state?.publishing;
      await save({
        status: uncertain
          ? "uncertain"
          : job.feed_state?.published || job.story_state?.published
            ? "partial"
            : "review",
        last_error: message,
      });
    }
    await db
      .from("ge_instagram_control")
      .update({ last_error: message })
      .eq("id", true)
      .eq("lease_id", runId);
    throw new Error(message);
  } finally {
    await db
      .from("ge_instagram_control")
      .update({ lease_id: null, lease_until: null, last_finished_at: new Date().toISOString() })
      .eq("id", true)
      .eq("lease_id", runId);
  }
}
