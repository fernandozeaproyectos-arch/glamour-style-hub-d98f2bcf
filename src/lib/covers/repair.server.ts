import type { CoverDb } from "./db.server";
import { prepareCover, coverCredit } from "./prepare.server";
import { findCommonsPhoto } from "../editorial/sources/commons-photo.server";
import { articlePhotoSubjects } from "./subjects";
import type { CoverEvidence } from "./prepare.server";

async function officialPressImage(pageUrl: string, eventName = "") {
  try {
    const page = new URL(pageUrl);
    if (page.protocol !== "https:") return null;
    const res = await fetch(page.href, {
      headers: { "User-Agent": "GlamourYEstiloCovers/1.0", Accept: "text/html" },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return null;
    const html = (await res.text()).slice(0, 600_000);
    const pick = (re: RegExp) => re.exec(html)?.[1];
    const found =
      pick(/<meta[^>]+property=["']og:image(?::secure_url)?["'][^>]+content=["']([^"']+)/i) ??
      pick(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image/i) ??
      pick(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)/i);
    let chosen = found && !/logo|favicon|default|placeholder/i.test(found) ? found : undefined;
    if (!chosen) {
      // Listing pages: the poster whose file name or alt text names this event.
      const words = eventName
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 5);
      for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
        const tag = m[0];
        const src = /(?:data-src|src)=["']([^"']+\.(?:jpe?g|png|webp)[^"']*)/i.exec(tag)?.[1];
        if (!src || /logo|icon|favicon|mapa|banner-app/i.test(src)) continue;
        const hay = (src + " " + (/alt=["']([^"']*)/i.exec(tag)?.[1] ?? ""))
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "");
        if (words.length && words.some((w) => hay.includes(w))) {
          chosen = src;
          break;
        }
      }
    }
    if (!chosen) return null;
    const image = new URL(chosen.replace(/&amp;/g, "&"), page);
    if (image.protocol !== "https:" || /logo|favicon|default|placeholder/i.test(image.pathname))
      return null;
    return { image: image.href, host: page.hostname.replace(/^www\./, "") };
  } catch {
    return null;
  }
}

/** Small durable batches: failures are visible and do not block the rest of the queue. */
export async function repairCovers(db: CoverDb, limit = 24) {
  const deadline = Date.now() + 75_000;
  const photos = new Map<string, Awaited<ReturnType<typeof findCommonsPhoto>>>();
  const snapshots = new Map<string, Awaited<ReturnType<typeof prepareCover>>>();
  const results: Array<{ kind: string; id: string; status: string; reason?: string }> = [];
  for (let i = 0; i < Math.min(Math.max(limit, 1), 32) && Date.now() < deadline; i++) {
    const claimed = await db.rpc("claim_cover_jobs", { batch_size: 1 });
    if (claimed.error) throw new Error("cover-queue-unavailable");
    const job = claimed.data?.[0];
    if (!job) break;
    let old: string | null = null;
    try {
      let raw: string | null = null;
      let prepared: Awaited<ReturnType<typeof prepareCover>> | undefined;
      const replacePhoto = async (subjects: string[], kind: "person" | "music") => {
        for (const subject of [...new Set(subjects)].slice(0, 2)) {
          if (Date.now() >= deadline) return false;
          const key = `${kind}:${subject}`;
          if (!photos.has(key)) {
            let failure: unknown;
            const photo = await findCommonsPhoto(
              subject,
              () => {},
              fetch,
              kind,
              async (candidate) => {
                const proof = {
                  alt: `Fotografía de archivo de ${candidate.subject}; no corresponde al evento anunciado.`,
                  sourceUrl: candidate.pageUrl,
                  credit: candidate.credit,
                  license: candidate.license,
                  licenseUrl: candidate.licenseUrl,
                  permission: `${candidate.license}; ${candidate.licenseUrl}; ${candidate.credit}`,
                };
                try {
                  snapshots.set(key, await prepareCover(db, candidate.url, proof));
                  return true;
                } catch (error) {
                  failure = error;
                  return false;
                }
              },
              Math.min(deadline, Date.now() + 30_000),
            );
            if (
              !photo &&
              failure instanceof Error &&
              /storage|metadata-save|project-unconfigured/.test(failure.message)
            )
              throw failure;
            photos.set(key, photo);
          }
          const photo = photos.get(key),
            snapshot = snapshots.get(key);
          if (!photo || !snapshot) continue;
          prepared = snapshot;
          raw = snapshot.url;
          evidence = {
            alt: `Fotografía de archivo de ${photo.subject}; no corresponde al evento anunciado.`,
            sourceUrl: photo.pageUrl,
            credit: photo.credit,
            license: photo.license,
            licenseUrl: photo.licenseUrl,
            permission: `${photo.license}; ${photo.licenseUrl}; ${photo.credit}`,
          };
          return true;
        }
        return false;
      };
      let evidence: CoverEvidence = { alt: "Fotografía de archivo" };
      let article: {
        title: string;
        tags: string[] | null;
        content: string | null;
        cover_image_url: string | null;
        cover_image_alt: string | null;
        is_published: boolean;
      } | null = null;
      if (job.kind === "article") {
        const row = await db
          .from("articles")
          .select("title,tags,content,cover_image_url,cover_image_alt,is_published")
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
          // Owner-authorized: official press image published by the venue/promoter for this event.
          const press = await officialPressImage(event.source_url, event.name);
          if (press) {
            try {
              // Free public converter normalizes WebP/AVIF press images to JPEG for storage and sharing.
              const jpeg = `https://wsrv.nl/?url=${encodeURIComponent(press.image)}&output=jpg&w=1600&q=85`;
              prepared = await prepareCover(db, jpeg, {
                alt: `${event.name}: imagen oficial de difusión del evento.`,
                sourceUrl: event.source_url,
                credit: `Cortesía de ${press.host}`,
                license: "Imagen oficial de prensa del evento",
                permission: `Material de difusión publicado por el recinto o promotor en ${event.source_url}; uso editorial para anunciar el evento.`,
                pressHost: "wsrv.nl",
              });
              raw = prepared.url;
              evidence.alt = `${event.name}: imagen oficial de difusión del evento.`;
            } catch (e) {
              console.error("[covers] press image failed", event.id, e);
            }
          }
        }
        if (!raw || /\/api\/public\/editorial-cover|^data:image\/svg/i.test(raw)) {
          // Do not interpret a show title (e.g. Macbeth) as the name of a real performer.
          const subjects = event.artists.length
            ? event.artists
            : event.category === "concert"
              ? [event.name]
              : [];
          await replacePhoto(subjects, event.artists.length ? "person" : "music");
        }
      }
      if (!raw && article)
        await replacePhoto(
          articlePhotoSubjects(
            article.title ?? "",
            article.cover_image_alt ?? "",
            article.tags ?? [],
          ),
          "person",
        );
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
      let cover = prepared;
      if (!cover) {
        try {
          cover = await prepareCover(db, raw, evidence);
        } catch (error) {
          if (
            article &&
            (await replacePhoto(
              articlePhotoSubjects(
                article.title ?? "",
                article.cover_image_alt ?? "",
                article.tags ?? [],
              ),
              "person",
            ))
          )
            cover = prepared;
          else throw error;
        }
      }
      if (!cover) throw new Error("cover-no-verified-photo");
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
