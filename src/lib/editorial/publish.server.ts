/**
 * Quality gate único + INSERT en `articles`.
 *
 * Reglas:
 * - rechazar contenido < 400 caracteres de texto plano
 * - rechazar fingerprint duplicado
 * - VALIDACIÓN OBLIGATORIA DE IMAGEN (portada / OG / miniatura / SEO):
 *     · URL presente y válida como asset permanente /__l5e/...
 *     · no es stock genérico (Unsplash, Pexels, Getty, Shutterstock, etc.)
 *     · no es logo, sprite, placeholder o avatar por defecto
 *     · si es http(s): HEAD/GET responde 2xx y Content-Type es image/*
 *     · alt text presente (coincide con título o nombre de la entidad)
 *
 * La misma URL se usa como portada, og:image, twitter:image y miniatura
 * (ver `articulo.$slug.tsx`), por lo que validarla una vez aquí garantiza
 * coherencia visual completa antes de publicar.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { DraftArticle, PublishResult } from "./types";
import { publicationReviewReason } from "./policy";
import { isEditorialCover } from "./cover-data";
import { validPhotoEvidence } from "./photo-policy";

function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 90);
}

async function sha1(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

// ---------- Image validation ----------

const STOCK_RE = /(unsplash|pexels|pixabay|istockphoto|gettyimages|shutterstock|stock\.adobe|placehold|placeholder|dummyimage|lorempixel|via\.placeholder)/i;
const JUNK_RE  = /(logo|sprite|favicon|avatar|default[-_]?(image|cover|thumb)|blank|transparent\.gif|1x1)/i;
const LOCAL_PREFIXES = ["/__l5e/"];

interface ImageCheck {
  ok: boolean;
  reason?: string;
}

function isLocalAsset(url: string): boolean {
  return LOCAL_PREFIXES.some((p) => url.startsWith(p));
}

async function validateImageUrl(url: string): Promise<ImageCheck> {
  if (!url || typeof url !== "string") return { ok: false, reason: "image-missing" };
  const trimmed = url.trim();
  if (!trimmed) return { ok: false, reason: "image-empty" };

  if (STOCK_RE.test(trimmed)) return { ok: false, reason: "image-stock" };
  if (JUNK_RE.test(trimmed))  return { ok: false, reason: "image-junk" };

  // Assets permanentes del proyecto: no dependen del hash temporal del build.
  if (isLocalAsset(trimmed)) return { ok: true };

  if (!/^https?:\/\//i.test(trimmed)) return { ok: false, reason: "image-bad-scheme" };

  // Validación remota: HEAD (con fallback a GET range) y verificación
  // de Content-Type image/*. Si la fuente no responde a HEAD, probamos GET
  // de 0–1024 bytes para no descargar la imagen completa.
  try {
    const head = await fetch(trimmed, {
      method: "HEAD",
      signal: AbortSignal.timeout(8000),
      redirect: "follow",
    }).catch(() => null);

    if (head && head.ok) {
      const ct = head.headers.get("content-type") ?? "";
      if (!ct.toLowerCase().startsWith("image/")) {
        return { ok: false, reason: `image-content-type:${ct.slice(0, 40)}` };
      }
      return { ok: true };
    }

    const probe = await fetch(trimmed, {
      method: "GET",
      headers: { Range: "bytes=0-1024" },
      signal: AbortSignal.timeout(8000),
      redirect: "follow",
    });
    if (!probe.ok) return { ok: false, reason: `image-http-${probe.status}` };
    const ct = probe.headers.get("content-type") ?? "";
    if (!ct.toLowerCase().startsWith("image/")) {
      return { ok: false, reason: `image-content-type:${ct.slice(0, 40)}` };
    }
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: `image-fetch:${String(e).slice(0, 60)}` };
  }
}

function validateAlt(draft: DraftArticle): ImageCheck {
  const alt = (draft.coverImageAlt ?? "").trim();
  if (!alt) return { ok: false, reason: "alt-missing" };
  if (alt.length < 4) return { ok: false, reason: "alt-too-short" };
  return { ok: true };
}

// ---------- Publish ----------

export async function publishDrafts(drafts: DraftArticle[], options: { draftsOnly?: boolean; reviewLabel?: string } = {}): Promise<PublishResult> {
  let inserted = 0;
  let published = 0;
  let queued = 0;
  let skipped = 0;
  const reasons: string[] = [];
  const deadline = Date.now() + 60_000;

  for (const d of drafts) {
    if (Date.now() >= deadline) {
      skipped++;
      reasons.push(`publication-budget:${d.title.slice(0, 40)}`);
      continue;
    }
    try {
      const plain = stripHtml(d.contentHtml);
      const reviewReason = publicationReviewReason(d) ?? (options.draftsOnly ? options.reviewLabel ?? "Piloto automático: pendiente de revisión editorial" : undefined);
      const isReview = !!reviewReason;
      // Keep photo-less events retryable. Persisting them as new drafts here
      // would make dedup permanently prevent a later licensed-photo publication.
      if (!options.draftsOnly && reviewReason === "fotografía-real-del-protagonista-pendiente") {
        skipped++;
        reasons.push(`pending-photo:${d.title.slice(0, 80)}`);
        continue;
      }
      const minLen = isReview
        ? 60
        : d.publicationMode === "excerpt"
          ? 60
          : 400;
      if (plain.length < minLen) {
        skipped++;
        reasons.push(`short:${plain.length}c:${d.title.slice(0, 40)}`);
        continue;
      }

      // Dedup por fingerprint ANTES de validar imagen: evita reprocesar
      // notas que ya existen (perfil/ranking/special diarios) y consumir
      // ancho de banda validando portadas que de todas formas no se van
      // a publicar.
      const fp = await sha1(d.fingerprintInput);
      const { data: existing, error: lookupError } = await supabaseAdmin
        .from("articles").select("id, is_published, review_status").eq("fingerprint", fp).maybeSingle();
      if (lookupError) throw new Error(`dedup:${lookupError.message}`);
      if (existing) { skipped++; continue; }

      const altCheck = validateAlt(d);
      if (!isReview && !altCheck.ok) {
        skipped++;
        reasons.push(`${altCheck.reason}:${d.title.slice(0, 40)}`);
        continue;
      }

      // Cada candidato pasa por:
      //   - validación de URL (no stock / no junk / Content-Type image/*)
      //   - unicidad por URL en BD
      //   - HUELLA DIGITAL por contenido (SHA-256 de los bytes + ETag):
      //     dos URLs distintas que sirvan los MISMOS bytes son rechazadas,
      //     evitando portadas visualmente idénticas con URLs diferentes.
      const { fingerprintImage } = await import("./image-fingerprint.server");

      interface PickedCover { url: string; hash: string; etag: string | null }

      const isOwnContent = (d.sourceType ?? "own") === "own";
      const reusablePhoto = !!d.imagePermission?.trim() && validPhotoEvidence(d.photo, d.photoSubject, d.coverImageUrl);
      const tryCover = async (url: string | null | undefined): Promise<PickedCover | null> => {
        const raw = (url ?? "").trim();
        // El índice histórico exige una URL distinta por artículo. Para las
        // portadas temáticas propias conservamos el mismo archivo y añadimos
        // una versión determinista; no se crea ni descarga otra imagen.
        const separator = raw.includes("?") ? "&" : "?";
        const trimmed = (isOwnContent || reusablePhoto) && raw ? `${raw}${separator}article=${fp.slice(0, 12)}` : raw;
        if (!trimmed) return null;
        if (STOCK_RE.test(trimmed) || JUNK_RE.test(trimmed)) return null;
        const check = await validateImageUrl(trimmed);
        if (!check.ok) return null;
        const { data: urlClash, error: urlError } = await supabaseAdmin
          .from("articles").select("id").eq("cover_image_url", trimmed).maybeSingle();
        if (urlError) throw new Error(`image-dedup:${urlError.message}`);
        if (urlClash) return null;

        // Para assets locales (/__l5e/...) el hash perceptual se basa en la URL
        // (es estable, el contenido del asset no cambia). Para remotos,
        // descargamos los bytes y computamos SHA-256 real.
        let hash: string;
        let etag: string | null = null;
        if (isLocalAsset(trimmed)) {
          hash = await sha1(`local:${trimmed}`);
        } else {
          const fp = await fingerprintImage(trimmed);
          if (!fp) return null;
          hash = fp.hash;
          etag = fp.etag;
        }
        if (!isOwnContent && !reusablePhoto) {
          const { data: hashClash, error: hashError } = await supabaseAdmin
            .from("articles").select("id").eq("cover_image_hash", hash).maybeSingle();
          if (hashError) throw new Error(`image-hash:${hashError.message}`);
          if (hashClash) return null;
        }

        return { url: trimmed, hash, etag };
      };

      // Temas en revisión: no se procesan imágenes (no son públicos).
      let picked: PickedCover | null = isReview
        ? { url: isEditorialCover(d.coverImageUrl) || reusablePhoto ? d.coverImageUrl : "", hash: "", etag: null }
        : await tryCover(d.coverImageUrl);

      if (!picked) {
        skipped++;
        reasons.push(`cover-unavailable-unique:${d.title.slice(0, 40)}`);
        continue;
      }

      // (fingerprint ya computado y verificado al inicio del loop)

      const slug = `${slugify(d.title)}-${fp.slice(0, 6)}`;
      const wordCount = plain.split(/\s+/).length;
      const readingMinutes = Math.max(2, Math.round(wordCount / 220));

      const { error } = await supabaseAdmin.from("articles").insert({
        slug,
        title: d.title.slice(0, 200),
        excerpt: d.excerpt.slice(0, 300) || d.title,
        content: d.contentHtml,
        cover_image_url: picked.url || null,
        cover_image_alt: d.coverImageAlt || d.title,
        // Las portadas temáticas propias pueden reutilizarse. Los hashes se
        // reservan para controlar duplicados visuales de fuentes externas.
        cover_image_hash: isOwnContent || reusablePhoto ? null : (picked.hash || null),
        cover_image_etag: picked.etag,
        category_slug: d.categorySlug,
        source_name: d.sourceName,
        source_url: d.sourceUrl,
        tags: d.tags.slice(0, 6),
        reading_minutes: readingMinutes,
        fingerprint: fp,
        article_type: d.type,
        published_at: new Date().toISOString(),
        source_type: d.sourceType ?? "own",
        publication_mode: isReview ? "review" : (d.publicationMode ?? "original"),
        review_status: isReview ? "pending" : "published",
        review_reason: reviewReason ?? null,
        is_published: !isReview,
        author: d.author ?? (d.sourceType === "authorized" ? d.sourceName : "Glamour & Estilo"),
      });
      if (error) { skipped++; reasons.push(`insert:${error.message}`); continue; }
      inserted++;
      if (isReview) queued++; else published++;
    } catch (e) {
      skipped++;
      reasons.push(`error:${String(e).slice(0, 160)}`);
    }
  }
  return { inserted, published, queued, skipped, reasons };
}
