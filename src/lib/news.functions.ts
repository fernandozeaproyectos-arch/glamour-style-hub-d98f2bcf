import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const CATEGORY_SLUGS = ["certamenes", "moda", "belleza", "celebridades", "glamour", "turismo"] as const;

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

async function assertAdmin(context: { supabase: any; userId: string }) {
  const { data } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (!data) throw new Error("Forbidden");
}

export const createNewsArticle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      title: z.string().trim().min(8).max(200),
      excerpt: z.string().trim().min(20).max(300),
      content: z.string().trim().min(80).max(60000),
      category_slug: z.enum(CATEGORY_SLUGS),
      cover_image_url: z.string().trim().min(1).max(2000).refine(
        (v) => /^https?:\/\//i.test(v) || v.startsWith("/__l5e/") || v.startsWith("/"),
        "URL de imagen inválida",
      ),
      cover_image_alt: z.string().trim().min(4).max(160),
      tags: z.array(z.string().trim().min(2).max(40)).max(6).default([]),
      is_published: z.boolean().default(true),
      author: z.string().trim().min(2).max(80).default("Redacción Glamour & Estilo"),
    }).parse(d)
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const plain = stripHtml(data.content);
    const wordCount = plain.split(/\s+/).filter(Boolean).length;
    const readingMinutes = Math.max(2, Math.round(wordCount / 220));
    const fp = await sha1(`manual:${data.title}:${plain.slice(0, 300)}`);
    const slug = `${slugify(data.title)}-${fp.slice(0, 6)}`;

    // Wrap plain text into paragraphs if no HTML provided
    const contentHtml = /<p|<h\d|<ul|<ol|<blockquote/.test(data.content)
      ? data.content
      : data.content
          .split(/\n\s*\n/)
          .map((p) => `<p>${p.trim().replace(/\n/g, "<br />")}</p>`)
          .join("\n");

    const { data: inserted, error } = await supabaseAdmin
      .from("articles")
      .insert({
        slug,
        title: data.title,
        excerpt: data.excerpt,
        content: contentHtml,
        cover_image_url: data.cover_image_url,
        cover_image_alt: data.cover_image_alt,
        category_slug: data.category_slug,
        source_name: "Glamour & Estilo",
        source_url: "",
        author: data.author,
        tags: data.tags,
        reading_minutes: readingMinutes,
        fingerprint: fp,
        article_type: "special",
        is_published: data.is_published,
        published_at: new Date().toISOString(),
      })
      .select("slug")
      .single();
    if (error) throw new Error(error.message);
    return { ok: true as const, slug: inserted.slug };
  });

export const listMyNews = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("articles")
      .select("id, slug, title, category_slug, is_published, published_at, cover_image_url")
      .order("published_at", { ascending: false })
      .limit(50);
    if (error) throw new Error(error.message);
    return { items: data ?? [] };
  });

export const deleteNewsArticle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("articles").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const toggleNewsPublished = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), is_published: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("articles").update({ is_published: data.is_published }).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const getNewsArticle = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("articles")
      .select("id, slug, title, excerpt, content, category_slug, cover_image_url, cover_image_alt, tags, author, is_published")
      .eq("id", data.id)
      .single();
    if (error) throw new Error(error.message);
    return row;
  });

export const updateNewsArticle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      id: z.string().uuid(),
      title: z.string().trim().min(8).max(200),
      excerpt: z.string().trim().min(20).max(300),
      content: z.string().trim().min(80).max(60000),
      category_slug: z.enum(CATEGORY_SLUGS),
      cover_image_url: z.string().trim().min(1).max(2000).refine(
        (v) => /^https?:\/\//i.test(v) || v.startsWith("/__l5e/") || v.startsWith("/"),
        "URL de imagen inválida",
      ),
      cover_image_alt: z.string().trim().min(4).max(160),
      tags: z.array(z.string().trim().min(2).max(40)).max(6).default([]),
      is_published: z.boolean().default(true),
      author: z.string().trim().min(2).max(80),
    }).parse(d)
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const plain = stripHtml(data.content);
    const wordCount = plain.split(/\s+/).filter(Boolean).length;
    const readingMinutes = Math.max(2, Math.round(wordCount / 220));
    const contentHtml = /<p|<h\d|<ul|<ol|<blockquote/.test(data.content)
      ? data.content
      : data.content
          .split(/\n\s*\n/)
          .map((p) => `<p>${p.trim().replace(/\n/g, "<br />")}</p>`)
          .join("\n");
    const { error } = await supabaseAdmin
      .from("articles")
      .update({
        title: data.title,
        excerpt: data.excerpt,
        content: contentHtml,
        category_slug: data.category_slug,
        cover_image_url: data.cover_image_url,
        cover_image_alt: data.cover_image_alt,
        tags: data.tags,
        author: data.author,
        is_published: data.is_published,
        reading_minutes: readingMinutes,
      })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const uploadCoverImage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      filename: z.string().trim().min(1).max(160),
      contentType: z.string().trim().regex(/^image\/(jpeg|jpg|png|webp|avif|gif)$/i),
      // base64 sin prefijo data:
      base64: z.string().min(20).max(15_000_000),
    }).parse(d)
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const ext = (data.filename.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
    const safeBase = data.filename
      .replace(/\.[^.]+$/, "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "cover";
    const path = `manual/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeBase}.${ext}`;

    // decode base64 → Uint8Array
    const bin = atob(data.base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);

    const { error: upErr } = await supabaseAdmin.storage
      .from("article-covers")
      .upload(path, bytes, { contentType: data.contentType, upsert: false });
    if (upErr) throw new Error(upErr.message);

    // URL firmada de muy larga duración (~10 años)
    const TEN_YEARS = 60 * 60 * 24 * 365 * 10;
    const { data: signed, error: signErr } = await supabaseAdmin.storage
      .from("article-covers")
      .createSignedUrl(path, TEN_YEARS);
    if (signErr || !signed?.signedUrl) throw new Error(signErr?.message || "No se pudo firmar la URL");

    return { url: signed.signedUrl, path };
  });

