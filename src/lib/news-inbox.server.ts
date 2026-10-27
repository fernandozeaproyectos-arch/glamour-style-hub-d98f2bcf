import { authorizedCoverCycle } from "./covers/auth.server";
import { githubRead, receiveGithubNews } from "./github-news.server";
import { parseNewsImport } from "./news-import";
import type { supabaseAdmin } from "@/integrations/supabase/client.server";

export async function newsInboxHook(request: Request) {
  if (!(await authorizedCoverCycle(request)))
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  try {
    // Intake stays drafts-only; publication is a separate, validated step afterwards.
    const received = await receiveGithubNews(db);
    const published = await publishVerifiedDrafts(db).catch((e) => [
      { error: e instanceof Error ? e.message : "publish step failed" },
    ]);
    return Response.json({ ...received, published }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "GitHub reception failed" },
      { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}

/** Re-verifies GitHub drafts once (vigencia, quality, 2 live sources, licensed photo, quotas) and publishes passing ones. */
async function publishVerifiedDrafts(db: typeof supabaseAdmin) {
  const { storyIsCurrent, qualityOk, quotaLeft } = await import("./news-autopublish");
  const { prepareCover } = await import("./covers/prepare.server");
  const { bogotaDayRange } = await import("./mcp/editorial-policy");
  const { importDraftRow } = await import("./news-import");
  const count = async (since: string) =>
    (await db.from("articles").select("id", { count: "exact", head: true })
      .eq("is_published", true).gte("published_at", since)).count ?? 99;
  let quota = quotaLeft(await count(new Date(Date.now() - 3_600_000).toISOString()),
    await count(bogotaDayRange().start));
  const reports: Record<string, unknown>[] = [];
  if (quota <= 0) return reports;
  const { data: waiting } = await db.from("articles").select("id, fingerprint, review_reason")
    .eq("is_published", false).eq("review_status", "pending")
    .like("review_reason", "Archivo %").not("review_reason", "like", "%Motivo:%")
    .order("created_at", { ascending: false }).limit(15);
  if (!waiting?.length) return reports;
  const { data: receipts } = await db.from("github_news_receipts")
    .select("file_path, commit_sha, results").in("status", ["complete", "pending"])
    .order("received_at", { ascending: false }).limit(40);
  const ids = new Set(waiting.map((w) => w.id));
  const sourceOk = async (url: string) => {
    try {
      const r = await fetch(url, {
        headers: { "User-Agent": "GlamourYEstiloBot/1.0 (+https://glamouryestilo.com)" },
        signal: AbortSignal.timeout(8000),
      });
      await r.body?.cancel();
      return r.status < 400;
    } catch { return false; }
  };
  for (const rc of receipts ?? []) {
    const results = (rc.results ?? []) as { id?: string }[];
    if (!results.some((r) => r.id && ids.has(r.id))) continue;
    let batch;
    try { batch = parseNewsImport(await githubRead(`contents/${rc.file_path}?ref=${rc.commit_sha}`, true)); }
    catch { continue; }
    for (const a of batch.articles) {
      const row = await importDraftRow(a, batch.batch_id);
      const hit = waiting.find((w) => w.fingerprint === row.fingerprint);
      if (!hit || !ids.has(hit.id)) continue;
      ids.delete(hit.id);
      let reason: string | null = null;
      let patch: Record<string, unknown> | null = null;
      if (quota <= 0) break;
      if (!storyIsCurrent(a.story_key)) reason = "sin fecha vigente";
      else if (!qualityOk(a.paragraphs)) reason = "calidad: 3-6 párrafos";
      else if ((await Promise.all(a.sources.map((s) => sourceOk(s.url)))).filter(Boolean).length < 2)
        reason = "fuentes no comprobadas (mínimo 2)";
      else {
        try {
          const cover = await prepareCover(db as never, a.cover.url, {
            alt: a.cover.alt, sourceUrl: a.cover.source_url, credit: a.cover.credit,
            license: a.cover.license, licenseUrl: a.cover.license_url,
          });
          quota--;
          patch = { is_published: true, publication_mode: "original", review_status: "published",
            review_reason: null, cover_image_url: cover.url, published_at: new Date().toISOString() };
        } catch (e) {
          reason = `foto sin derechos comprobados (${e instanceof Error ? e.message : "error"})`;
        }
      }
      const { data: upd, error } = await db.from("articles")
        .update((patch ?? { review_reason: `${hit.review_reason} Motivo: ${reason}` }) as never)
        .eq("id", hit.id).eq("is_published", false).select("id, slug, is_published").single();
      reports.push({ title: a.title, ...(error ? { error: error.message } : upd), reason: reason ?? undefined });
    }
  }
  return reports;
}
