import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const CATEGORIES = [
  "reina_belleza","modelo","conductora","edecan","influencer",
  "creadora_contenido","actriz","presentadora","empresaria","otra",
] as const;

const STATUSES = [
  "nuevo","en_revision","aprobado","vinculado","no_seleccionado",
] as const;

const submitSchema = z.object({
  full_name: z.string().trim().min(2).max(120),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  instagram: z.string().trim().min(1).max(120),
  facebook: z.string().trim().max(200).optional().or(z.literal("")),
  tiktok: z.string().trim().max(120).optional().or(z.literal("")),
  youtube: z.string().trim().max(200).optional().or(z.literal("")),
  website: z.string().trim().max(200).optional().or(z.literal("")),
  category: z.enum(CATEGORIES),
  experience: z.string().trim().max(3000).optional().or(z.literal("")),
  languages: z.string().trim().max(300).optional().or(z.literal("")),
  availability: z.array(z.string().max(60)).max(20).default([]),
  book_url: z.string().max(500).optional().or(z.literal("")),
  cv_url: z.string().max(500).optional().or(z.literal("")),
  photo_urls: z.array(z.string().max(500)).max(10).default([]),
  consent_accepted: z.literal(true),
  honeypot: z.string().max(0).optional(),
});

export const submitTalentApplication = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => submitSchema.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { honeypot: _h, ...payload } = data;
    const { data: row, error } = await supabaseAdmin
      .from("talent_applications")
      .insert({
        ...payload,
        phone: payload.phone || null,
        facebook: payload.facebook || null,
        tiktok: payload.tiktok || null,
        youtube: payload.youtube || null,
        website: payload.website || null,
        experience: payload.experience || null,
        languages: payload.languages || null,
        book_url: payload.book_url || null,
        cv_url: payload.cv_url || null,
      })
      .select("id")
      .single();
    if (error) {
      console.error("[talent] insert error", error);
      throw new Error("No se pudo registrar tu perfil. Intenta de nuevo.");
    }
    return { id: row.id };
  });

export const getIsAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    return { isAdmin: Boolean(data) };
  });

export const listTalentApplications = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      search: z.string().max(120).optional().default(""),
      city: z.string().max(80).optional().default(""),
      category: z.enum([...CATEGORIES, "all"] as const).default("all"),
      status: z.enum([...STATUSES, "all"] as const).default("all"),
      availability: z.string().max(60).optional().default(""),
    }).parse(d ?? {})
  )
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden");

    let q = context.supabase
      .from("talent_applications")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500);
    if (data.search) {
      q = q.or(
        `full_name.ilike.%${data.search}%,email.ilike.%${data.search}%,instagram.ilike.%${data.search}%`
      );
    }
    if (data.city) q = q.ilike("city", `%${data.city}%`);
    if (data.category !== "all") q = q.eq("category", data.category);
    if (data.status !== "all") q = q.eq("status", data.status);
    if (data.availability) q = q.contains("availability", [data.availability]);

    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return { applications: rows ?? [] };
  });

export const updateTalentStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      id: z.string().uuid(),
      status: z.enum(STATUSES),
      admin_notes: z.string().max(2000).optional(),
    }).parse(d)
  )
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden");
    const patch: Record<string, unknown> = { status: data.status };
    if (data.admin_notes !== undefined) patch.admin_notes = data.admin_notes;
    const { error } = await context.supabase
      .from("talent_applications")
      .update(patch)
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const getSignedTalentFileUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      bucket: z.enum(["talent-books", "talent-cvs", "talent-photos"]),
      path: z.string().min(1).max(500),
    }).parse(d)
  )
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!isAdmin) throw new Error("Forbidden");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: signed, error } = await supabaseAdmin.storage
      .from(data.bucket)
      .createSignedUrl(data.path, 60 * 10);
    if (error) throw new Error(error.message);
    return { url: signed.signedUrl };
  });
