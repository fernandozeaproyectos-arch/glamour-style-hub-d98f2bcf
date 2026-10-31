/* ============================================================
   Datos del admin 2.0 — server functions protegidas.
   ============================================================ */
import { createServerFn } from "@tanstack/react-start";
import { dbWrite } from "@/lib/v2/db.server";
import { requireAdmin, isAdminRequest } from "@/lib/v2/auth.server";
import { bogotaDayStart, dailyNewsLimit } from "@/lib/v2/ingest/limits";
import { runIngestion } from "@/lib/v2/ingest/engine";
import type { Article, EventRow, Feed } from "@/lib/v2/types";

export const checkAdminSession = createServerFn({ method: "GET" }).handler(async () => {
  return { ok: await isAdminRequest() };
});

export const getAdminDashboard = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdmin();
  const db = await dbWrite();
  const todayStart = bogotaDayStart();
  const [total, today, feeds, runs] = await Promise.all([
    db.from("ge_articles").select("*", { count: "exact", head: true }),
    db
      .from("ge_articles")
      .select("*", { count: "exact", head: true })
      .eq("status", "published")
      .gte("created_at", todayStart),
    db.from("ge_feeds").select("*", { count: "exact", head: true }).eq("active", true),
    db.from("ge_ingest_runs").select("*").order("ran_at", { ascending: false }).limit(1),
  ]);
  return {
    dailyLimit: dailyNewsLimit(),
    total: total.count ?? 0,
    today: today.count ?? 0,
    feeds: feeds.count ?? 0,
    lastRun: (runs.data?.[0] ?? null) as {
      ran_at: string;
      items_seen: number;
      generated: number;
      skipped_dupes: number;
      skipped_old: number;
      errors: string[] | null;
    } | null,
  };
});

export const runIngestNow = createServerFn({ method: "POST" }).handler(async () => {
  await requireAdmin();
  const result = await runIngestion();
  return result;
});

export const getAdminArticles = createServerFn({ method: "GET" })
  .inputValidator((status: string) => status)
  .handler(async ({ data: status }) => {
    await requireAdmin();
    const db = await dbWrite();
    let q = db
      .from("ge_articles")
      .select("*, ge_categories(name)")
      .order("created_at", { ascending: false })
      .limit(60);
    if (status !== "all") q = q.eq("status", status);
    const { data, error } = await q;
    if (error) throw new Error(error.message);
    return ((data ?? []) as unknown as Array<Record<string, unknown>>).map((r) => ({
      ...(r as unknown as Article),
      category_name: (r.ge_categories as { name?: string } | null)?.name ?? null,
    }));
  });

export const getAdminArticle = createServerFn({ method: "GET" })
  .inputValidator((id: string) => id)
  .handler(async ({ data: id }) => {
    await requireAdmin();
    const db = await dbWrite();
    const { data, error } = await db
      .from("ge_articles")
      .select("*")
      .eq("id", id)
      .limit(1)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as unknown as Article) ?? null;
  });

export const getAdminEvents = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdmin();
  const db = await dbWrite();
  const { data, error } = await db
    .from("ge_events")
    .select("*")
    .order("starts_at", { ascending: true })
    .limit(100);
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as EventRow[];
});

export const getAdminFeeds = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdmin();
  const db = await dbWrite();
  const { data, error } = await db
    .from("ge_feeds")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as Feed[];
});
