import type { CoverDb } from "./db.server";
import { prepareCover, coverCredit } from "./prepare.server";
import { findCommonsPhoto } from "../editorial/sources/commons-photo.server";
import type { CoverEvidence } from "./prepare.server";

/** Small durable batches: failures are visible and do not block the rest of the queue. */
export async function repairCovers(db: CoverDb, limit = 24) {
  const deadline = Date.now() + 75_000;
  const photos = new Map<string, Awaited<ReturnType<typeof findCommonsPhoto>>>();
  const results: Array<{ kind: string; id: string; status: string; reason?: string }> = [];
  for (let i = 0; i < Math.min(Math.max(limit, 1), 32) && Date.now() < deadline; i++) {
    const claimed = await db.rpc("claim_cover_jobs", { batch_size: 1 });
    if (claimed.error) throw new Error("cover-queue-unavailable");
    const job = claimed.data?.[0];
    if (!job) break;
    let old: string | null = null;
    try {
      let raw: string | null = null;
      let evidence: CoverEvidence = { alt: "Fotografía de archivo" };
      let article: {
        content: string | null;
        cover_image_url: string | null;
        cover_image_alt: string | null;
        is_published: boolean;
      } | null = null;
      if (job.kind === "article") {
        const row = await db
          .from("articles")
          .select("content,cover_image_url,cover_image_alt,is_published")
          .eq("id", job.entity_id)
          .maybeSingle();
        if (row.error) throw new Error("cover-article-read-failed");
        article = row.data;
        if (!article?.is_published) throw new Error("cover-not-published");
        raw = article.cover_image_url;
        old = raw;
        evidence.alt = article.cover_image_alt ?? "Fotografía de archivo";
      } else {
        const row = await db
          .from("agenda_events")
          .select("*")
          .eq("id", job.entity_id)
          .maybeSingle();
        if (row.error) throw new Error("cover-agenda-read-failed");
        const event = row.data;
        if (!event?.is_published) throw new Error("cover-not-published");
        raw = event.image_url;
        old = raw;
        evidence = {
          alt: event.image_alt ?? "Fotografía de archivo",
          sourceUrl: event.image_source_url ?? undefined,
          credit: event.image_credit ?? undefined,
          license: event.image_license ?? undefined,
          licenseUrl: event.image_license_url ?? undefined,
          permission: event.image_permission ?? undefined,
        };
        if (!raw || /\/api\/public\/editorial-cover|^data:image\/svg/i.test(raw)) {
          // Do not interpret a show title (e.g. Macbeth) as the name of a real performer.
          const subjects = event.artists.length
            ? event.artists
            : event.category === "concert"
              ? [event.name]
              : [];
          for (const subject of [...new Set(subjects)].slice(0, 2)) {
            // A concert's entire title may resolve only to an exact musical entity;
            // never strip words or interpret an opera/play title as a real person.
            const kind = event.artists.length ? "person" : "music";
            const key = `${kind}:${subject}`;
            if (!photos.has(key))
              photos.set(key, await findCommonsPhoto(subject, () => {}, fetch, kind));
            const photo = photos.get(key);
            if (!photo) continue;
            raw = photo.url;
            evidence = {
              alt: `Fotografía de archivo de ${photo.subject}; no corresponde al evento anunciado.`,
              sourceUrl: photo.pageUrl,
              credit: photo.credit,
              license: photo.license,
              licenseUrl: photo.licenseUrl,
              permission: `${photo.license}; ${photo.licenseUrl}; ${photo.credit}`,
            };
            break;
          }
        }
      }
      if (!raw) throw new Error("cover-no-verified-photo");
      // Own legacy uploads: keep the owner's existing file, never a third-party OG image.
      const parsed = new URL(raw, "https://glamouryestilo.com");
      const project = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL;
      if (
        project &&
        parsed.origin === new URL(project).origin &&
        /^\/storage\/v1\/object\/(?:sign|public)\/article-covers\//.test(parsed.pathname)
      ) {
        const bucketPath = decodeURIComponent(
          parsed.pathname.replace(/^\/storage\/v1\/object\/(?:sign|public)\/article-covers\//, ""),
        );
        const fresh = await db.storage.from("article-covers").createSignedUrl(bucketPath, 120);
        if (fresh.error || !fresh.data) throw new Error("cover-owned-storage-unavailable");
        raw = fresh.data.signedUrl;
        evidence = {
          ...evidence,
          sourceUrl: "https://glamouryestilo.com",
          credit: evidence.credit ?? "Archivo Glamour & Estilo",
          license: evidence.license ?? "Archivo propio; conservar autorización original",
          permission:
            evidence.permission ??
            "Migración técnica de una portada ya subida al almacenamiento editorial; no concede derechos nuevos.",
        };
      }
      const cover = await prepareCover(db, raw, evidence);
      if (job.kind === "article") {
        let q = db
          .from("articles")
          .update({
            cover_image_url: cover.url,
            content: article!.content?.includes(cover.asset.source_url)
              ? article!.content
              : (article!.content ?? "") + "\n" + coverCredit(cover.asset),
          })
          .eq("id", job.entity_id)
          .eq("is_published", true);
        q = article!.content === null ? q.is("content", null) : q.eq("content", article!.content);
        q = old === null ? q.is("cover_image_url", null) : q.eq("cover_image_url", old);
        const changed = await q.select("id");
        if (changed.error || !changed.data?.length)
          throw new Error("cover-record-changed-or-write-failed");
      } else {
        let q = db
          .from("agenda_events")
          .update({
            image_url: cover.url,
            image_alt: evidence.alt,
            image_source_url: cover.asset.source_url,
            image_credit: cover.asset.credit,
            image_license: cover.asset.license,
            image_license_url: cover.asset.license_url || null,
            image_permission: cover.asset.permission,
          })
          .eq("id", job.entity_id)
          .eq("is_published", true);
        q = old === null ? q.is("image_url", null) : q.eq("image_url", old);
        const changed = await q.select("id");
        if (changed.error || !changed.data?.length)
          throw new Error("cover-record-changed-or-write-failed");
      }
      const saved = await db
        .from("cover_jobs")
        .update({ status: "ready", last_error: null })
        .eq("id", job.id);
      if (saved.error) throw new Error("cover-queue-write-failed");
      results.push({ kind: job.kind, id: job.entity_id, status: "ready" });
    } catch (error) {
      console.error("[covers] job failed", job.kind, job.entity_id, error);
      const message =
        error instanceof Error && /^cover-[a-z0-9-]+$/.test(error.message)
          ? error.message
          : "cover-processing-failed";
      const transient =
        /http-(429|5\d\d)|storage|write-failed|unavailable|processing-failed|record-changed/.test(
          message,
        );
      const status = transient && job.attempts < 4 ? "pending" : "needs_review";
      await db
        .from("cover_jobs")
        .update({
          status,
          last_error: message,
          next_check_at: new Date(
            Date.now() + Math.min(24, 2 ** job.attempts) * 3600_000,
          ).toISOString(),
        })
        .eq("id", job.id);
      results.push({ kind: job.kind, id: job.entity_id, status, reason: message });
    }
  }
  return { processed: results.length, results };
}
