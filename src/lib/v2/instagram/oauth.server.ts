import { isAdminRequest } from "../auth.server";
import { instagramConfig, saveInstagramConfig } from "./db.server";
import { INSTAGRAM_USERNAME } from "./caption";
import { GRAPH, meta, tokenRequest } from "./meta.server";
const CALLBACK = "https://glamouryestilo.com/api/public/instagram/callback";
const stateCookie = "ge_instagram_oauth";
const cookie = (v: string, age: number) =>
  `${stateCookie}=${v}; Path=/api/public/instagram; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
const redirect = (path: string, clear = false) =>
  new Response(null, {
    status: 303,
    headers: {
      Location: path,
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      ...(clear ? { "Set-Cookie": cookie("", 0) } : {}),
    },
  });
export async function connectInstagram() {
  if (!(await isAdminRequest())) return redirect("/admin/login");
  const config = await instagramConfig();
  if (!config.instagram_app_id || !config.instagram_app_secret)
    return redirect("/admin/instagram?e=config");
  const state = crypto.randomUUID();
  const params = new URLSearchParams({
    enable_fb_login: "0",
    force_authentication: "1",
    client_id: config.instagram_app_id,
    redirect_uri: CALLBACK,
    response_type: "code",
    scope: "instagram_business_basic,instagram_business_content_publish",
    state,
  });
  return new Response(null, {
    status: 303,
    headers: {
      Location: "https://www.instagram.com/oauth/authorize?" + params,
      "Set-Cookie": cookie(state, 600),
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
export async function instagramCallback(request: Request) {
  if (!(await isAdminRequest())) return redirect("/admin/login", true);
  const url = new URL(request.url),
    state = url.searchParams.get("state");
  const actual = (request.headers.get("cookie") || "")
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(stateCookie + "="))
    ?.slice(stateCookie.length + 1);
  if (!state || !actual || state !== actual) return redirect("/admin/instagram?e=state", true);
  if (url.searchParams.has("error")) return redirect("/admin/instagram?e=denied", true);
  const code = url.searchParams.get("code");
  if (!code) return redirect("/admin/instagram?e=denied", true);
  try {
    const config = await instagramConfig();
    const short = await tokenRequest(
      "https://api.instagram.com/oauth/access_token",
      new URLSearchParams({
        client_id: config.instagram_app_id,
        client_secret: config.instagram_app_secret,
        grant_type: "authorization_code",
        redirect_uri: CALLBACK,
        code,
      }),
    );
    const long = await tokenRequest(
      "https://graph.instagram.com/access_token?" +
        new URLSearchParams({
          grant_type: "ig_exchange_token",
          client_secret: config.instagram_app_secret,
          access_token: short.access_token,
        }),
    );
    const profile = await meta("me?fields=user_id,username", long.access_token);
    if (String(profile.username).toLowerCase() !== INSTAGRAM_USERNAME)
      return redirect("/admin/instagram?e=account", true);
    const id = String(profile.user_id || profile.id || short.user_id),
      seconds = Number(long.expires_in);
    if (!/^\d+$/.test(id) || !Number.isFinite(seconds) || seconds <= 0)
      throw new Error("Respuesta de autorización incompleta");
    await saveInstagramConfig({
      instagram_user_id: id,
      instagram_username: INSTAGRAM_USERNAME,
      instagram_access_token: long.access_token,
      instagram_expires_at: new Date(Date.now() + seconds * 1000).toISOString(),
      instagram_enabled: "true",
      instagram_stories: config.instagram_stories || "true",
    });
    return redirect("/admin/instagram?connected=1", true);
  } catch {
    return redirect("/admin/instagram?e=connection", true);
  }
}
