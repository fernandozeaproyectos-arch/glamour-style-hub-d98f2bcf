/** Helpers de servidor del sistema editorial de Instagram. */
import { SLOTS, mxToday, addDays, slotInstant, type Slot } from "./types";

type Admin = Awaited<typeof import("@/integrations/supabase/client.server")>["supabaseAdmin"];

export async function admin(): Promise<Admin> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export function stripTags(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&[a-z]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Busca el próximo slot libre a partir de hoy (hora de Ciudad de México). */
export async function nextFreeSlot(
  db: Admin,
  horizonDays = 21,
): Promise<{ date: string; slot: Slot } | null> {
  const from = mxToday();
  const to = addDays(from, horizonDays);
  const { data } = await db
    .from("instagram_posts")
    .select("scheduled_date, slot")
    .gte("scheduled_date", from)
    .lte("scheduled_date", to)
    .not("scheduled_date", "is", null);

  const taken = new Set((data ?? []).map((r) => `${r.scheduled_date}#${r.slot}`));
  const now = Date.now();
  for (let i = 0; i <= horizonDays; i++) {
    const date = addDays(from, i);
    for (const slot of SLOTS) {
      if (taken.has(`${date}#${slot}`)) continue;
      if (new Date(slotInstant(date, slot)).getTime() <= now + 10 * 60 * 1000) continue;
      return { date, slot };
    }
  }
  return null;
}

/** Sube el PNG renderizado al bucket privado y devuelve la ruta de storage. */
export async function storeRendered(db: Admin, postId: string, base64: string): Promise<string> {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const path = `posts/${postId}.jpg`;
  const { error } = await db.storage
    .from("instagram-posts")
    .upload(path, bytes, { contentType: "image/jpeg", upsert: true });
  if (error) throw new Error(error.message);
  return path;
}

/** Sube la historia 1080×1920 renderizada al bucket privado. */
export async function storeStory(db: Admin, postId: string, base64: string): Promise<string> {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const path = `stories/${postId}.jpg`;
  const { error } = await db.storage
    .from("instagram-posts")
    .upload(path, bytes, { contentType: "image/jpeg", upsert: true });
  if (error) throw new Error(error.message);
  return path;
}
