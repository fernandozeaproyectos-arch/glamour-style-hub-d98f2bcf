/**
 * Token de Instagram con renovación automática.
 * El token vigente vive en la tabla privada instagram_token (solo service_role);
 * el secreto IG_ACCESS_TOKEN sirve como semilla y respaldo.
 * Instagram permite renovar tokens de larga duración (60 días) una vez que tienen >24 h.
 */
const REFRESH_EVERY_MS = 5 * 24 * 60 * 60 * 1000;

async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function refresh(token: string): Promise<{ token: string; expiresIn: number } | null> {
  const res = await fetch(
    `https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(token)}`,
  );
  const json = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error?: { message?: string } };
  if (!res.ok || !json.access_token) {
    console.error("[instagram-token] renovación falló", res.status, json.error?.message);
    return null;
  }
  return { token: json.access_token, expiresIn: json.expires_in ?? 5184000 };
}

async function save(token: string, expiresIn: number) {
  const client = await db();
  await client.from("instagram_token").upsert({
    id: true,
    access_token: token,
    refreshed_at: new Date().toISOString(),
    expires_at: new Date(Date.now() + expiresIn * 1000).toISOString(),
  });
}

/** Devuelve el token vigente; si toca, lo renueva. */
export async function getInstagramToken(): Promise<string> {
  const envToken = process.env["IG_ACCESS_TOKEN"]?.trim() || null;
  const client = await db();
  const { data: row } = await client.from("instagram_token").select("*").eq("id", true).maybeSingle();

  const stored = row && (!row.expires_at || new Date(row.expires_at).getTime() > Date.now()) ? row.access_token : null;
  const due = !row || Date.now() - new Date(row.refreshed_at).getTime() > REFRESH_EVERY_MS || !stored;

  if (due) {
    // Intenta renovar el token guardado y, si no sirve, el secreto (p. ej. recién reemplazado).
    for (const candidate of [stored, envToken]) {
      if (!candidate) continue;
      const fresh = await refresh(candidate);
      if (fresh) {
        await save(fresh.token, fresh.expiresIn);
        return fresh.token;
      }
    }
  }
  const token = stored ?? envToken;
  if (!token) throw new Error("Instagram no está configurado: falta IG_ACCESS_TOKEN.");
  return token;
}

/** Si Instagram rechaza el token guardado, se descarta para volver al secreto. */
export async function discardStoredToken() {
  const client = await db();
  await client.from("instagram_token").delete().eq("id", true);
}
