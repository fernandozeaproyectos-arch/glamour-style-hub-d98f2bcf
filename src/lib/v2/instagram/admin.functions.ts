import { createServerFn } from "@tanstack/react-start";
import { requireAdmin } from "../auth.server";
import { instagramConfig, saveInstagramConfig, socialDb } from "./db.server";
import type { InstagramJob } from "./types";
import { INSTAGRAM_USERNAME } from "./caption";

export const getInstagramStatus = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdmin();
  const config = await instagramConfig(),
    db = await socialDb();
  const [jobs, control, schedule] = await Promise.all([
    db
      .from("ge_instagram_jobs")
      .select("id,article_id,article_snapshot,feed_state,story_state,status,last_error,created_at")
      .order("created_at", { ascending: false })
      .limit(20),
    db
      .from("ge_instagram_control")
      .select("last_started_at,last_finished_at,last_error,next_due_at")
      .eq("id", true)
      .maybeSingle(),
    db.rpc("ge_instagram_schedule_status", {}),
  ]);
  const missing = jobs.error && ["42P01", "PGRST205"].includes(jobs.error.code);
  if ((jobs.error && !missing) || (control.error && !missing) || (schedule.error && !missing))
    throw new Error("No se pudo consultar el estado de Instagram");
  return {
    installed: !missing,
    expected: INSTAGRAM_USERNAME,
    appConfigured: !!config.instagram_app_id && !!config.instagram_app_secret,
    connected: !!config.instagram_access_token && config.instagram_username === INSTAGRAM_USERNAME,
    username: config.instagram_username || null,
    expires: config.instagram_expires_at || null,
    enabled: config.instagram_enabled === "true",
    stories: config.instagram_stories !== "false",
    jobs: (jobs.data || []) as InstagramJob[],
    control: control.data,
    schedule: schedule.data,
  };
});
export const saveInstagramSettings = createServerFn({ method: "POST" })
  .inputValidator((form: FormData) => form)
  .handler(async ({ data: form }) => {
    await requireAdmin();
    const config = await instagramConfig();
    const appId = String(form.get("app_id") || "").trim(),
      appSecret = String(form.get("app_secret") || "").trim();
    if (appId && !/^\d{5,40}$/.test(appId))
      throw new Error("El ID de la app debe contener solo números");
    const values: Record<string, string> = {
      instagram_stories: form.get("stories") === "on" ? "true" : "false",
      instagram_enabled:
        form.get("enabled") === "on" && !!config.instagram_access_token ? "true" : "false",
    };
    if (appId) values.instagram_app_id = appId;
    if (appSecret) values.instagram_app_secret = appSecret;
    await saveInstagramConfig(values);
    return { ok: true };
  });
