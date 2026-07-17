import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertAdmin, slugify } from "@/lib/news-utils";

const imageUrl = z.string().trim().min(1).max(2000).refine(
  (v) => /^https?:\/\//i.test(v) || v.startsWith("/"),
  "URL inválida",
);

const personalityInput = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().min(2).max(120).regex(/^[a-z0-9-]+$/).optional(),
  title: z.string().trim().max(160).optional().nullable(),
  subtitle: z.string().trim().max(240).optional().nullable(),
  origin: z.string().trim().max(160).optional().nullable(),
  age: z.number().int().min(1).max(120).optional().nullable(),
  quote: z.string().trim().max(500).optional().nullable(),
  short_bio: z.string().trim().max(800).optional().nullable(),
  instagram_handle: z.string().trim().max(80).optional().nullable(),
  cover_image_url: imageUrl,
  gallery_image_urls: z.array(imageUrl).max(20).default([]),
  bio_paragraphs: z.array(z.string().trim().min(1).max(2000)).max(20).default([]),
  is_published: z.boolean().default(true),
  sort_order: z.number().int().min(0).max(9999).default(0),
  published_at: z.string().min(4).max(40), // ISO date/datetime
});

const updateInput = personalityInput.extend({ id: z.string().uuid() });

export const listPersonalitiesAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("personalities")
      .select("id, slug, name, title, cover_image_url, is_published, sort_order, published_at")
      .order("sort_order", { ascending: true })
      .order("published_at", { ascending: false })
      .limit(100);
    if (error) throw new Error(error.message);
    return { items: data ?? [] };
  });

export const getPersonalityAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("personalities")
      .select("*")
      .eq("id", data.id)
      .single();
    if (error) throw new Error(error.message);
    return row;
  });

export const createPersonality = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => personalityInput.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const slug = data.slug || `${slugify(data.name)}-${Math.random().toString(36).slice(2, 6)}`;
    const { data: row, error } = await supabaseAdmin
      .from("personalities")
      .insert({
        name: data.name,
        slug,
        title: data.title || null,
        subtitle: data.subtitle || null,
        origin: data.origin || null,
        age: data.age ?? null,
        quote: data.quote || null,
        short_bio: data.short_bio || null,
        instagram_handle: data.instagram_handle || null,
        cover_image_url: data.cover_image_url,
        gallery_image_urls: data.gallery_image_urls as unknown as never,
        bio_paragraphs: data.bio_paragraphs as unknown as never,
        is_published: data.is_published,
        sort_order: data.sort_order,
        published_at: new Date(data.published_at).toISOString(),
      })
      .select("slug")
      .single();
    if (error) throw new Error(error.message);
    return { ok: true as const, slug: row.slug };
  });

export const updatePersonality = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => updateInput.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("personalities")
      .update({
        name: data.name,
        slug: data.slug || undefined,
        title: data.title || null,
        subtitle: data.subtitle || null,
        origin: data.origin || null,
        age: data.age ?? null,
        quote: data.quote || null,
        short_bio: data.short_bio || null,
        instagram_handle: data.instagram_handle || null,
        cover_image_url: data.cover_image_url,
        gallery_image_urls: data.gallery_image_urls as unknown as never,
        bio_paragraphs: data.bio_paragraphs as unknown as never,
        is_published: data.is_published,
        sort_order: data.sort_order,
        published_at: new Date(data.published_at).toISOString(),
      })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const deletePersonality = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("personalities").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });

export const uploadPersonalityImage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      filename: z.string().trim().min(1).max(160),
      contentType: z.string().trim().regex(/^image\/(jpeg|jpg|png|webp|avif|gif)$/i),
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
      .slice(0, 60) || "photo";
    const path = `personalities/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeBase}.${ext}`;

    const bin = atob(data.base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);

    const { error: upErr } = await supabaseAdmin.storage
      .from("article-covers")
      .upload(path, bytes, { contentType: data.contentType, upsert: false });
    if (upErr) throw new Error(upErr.message);

    const TEN_YEARS = 60 * 60 * 24 * 365 * 10;
    const { data: signed, error: signErr } = await supabaseAdmin.storage
      .from("article-covers")
      .createSignedUrl(path, TEN_YEARS);
    if (signErr || !signed?.signedUrl) throw new Error(signErr?.message || "No se pudo firmar la URL");

    return { url: signed.signedUrl, path };
  });
