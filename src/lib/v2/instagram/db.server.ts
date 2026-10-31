import type { SupabaseClient } from "@supabase/supabase-js";
import { dbWrite } from "../db.server";
export async function socialDb(): Promise<SupabaseClient> {
  return (await dbWrite()) as unknown as SupabaseClient;
}
const KEYS = [
  "instagram_app_id",
  "instagram_app_secret",
  "instagram_user_id",
  "instagram_username",
  "instagram_access_token",
  "instagram_expires_at",
  "instagram_enabled",
  "instagram_stories",
];
export async function instagramConfig() {
  const db = await socialDb();
  const { data, error } = await db.from("ge_config").select("key,value").in("key", KEYS);
  if (error) throw new Error("No se pudo leer la configuración privada de Instagram");
  return Object.fromEntries(
    (data || []).map((r: { key: string; value: string }) => [r.key, r.value]),
  ) as Record<string, string>;
}
export async function saveInstagramConfig(values: Record<string, string>) {
  const db = await socialDb();
  const { error } = await db.from("ge_config").upsert(
    Object.entries(values).map(([key, value]) => ({
      key,
      value,
      updated_at: new Date().toISOString(),
    })),
    { onConflict: "key" },
  );
  if (error) throw new Error("No se pudo guardar la configuración de Instagram");
}
