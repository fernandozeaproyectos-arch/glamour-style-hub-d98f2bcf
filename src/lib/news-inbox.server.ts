import { authorizedCoverCycle } from "./covers/auth.server";
import { parseNewsImport } from "./news-import";
import { saveImportDrafts } from "./news-import.server";

// Bundled server-side: private repo files never become public static assets.
const inbox = import.meta.glob("../../newsroom/inbox/*.json", { query: "?raw", import: "default" });
export async function newsInboxHook(request: Request) {
  if (!(await authorizedCoverCycle(request)))
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const reports = [];
  const { storyIsCurrent, qualityOk, quotaLeft } = await import("./news-autopublish");
  const { prepareCover } = await import("./covers/prepare.server");
  const { bogotaDayRange } = await import("./mcp/editorial-policy");
  const count = async (since: string) =>
    (
      await db
        .from("articles")
        .select("id", { count: "exact", head: true })
        .eq("is_published", true)
        .gte("published_at", since)
    ).count ?? 99;
  let quota = quotaLeft(
    await count(new Date(Date.now() - 3_600_000).toISOString()),
    await count(bogotaDayRange().start),
  );
  const sourceOk = async (url: string) => {
    try {
      const r = await fetch(url, {
        headers: { "User-Agent": "GlamourYEstiloBot/1.0 (+https://glamouryestilo.com)" },
        signal: AbortSignal.timeout(8000),
      });
      await r.body?.cancel();
      return r.status < 400;
    } catch {
      return false;
    }
  };
  const verify: import("./news-import.server").Verifier = async (a) => {
    if (quota <= 0) return { ok: false, reason: "cupo horario/diario agotado" };
    if (!storyIsCurrent(a.story_key)) return { ok: false, reason: "sin fecha vigente" };
    if (!qualityOk(a.paragraphs)) return { ok: false, reason: "calidad: 3-6 párrafos" };
    const live = (await Promise.all(a.sources.map((s) => sourceOk(s.url)))).filter(Boolean);
    if (live.length < 2) return { ok: false, reason: "fuentes no comprobadas (mínimo 2)" };
    try {
      const cover = await prepareCover(db as never, a.cover.url, {
        alt: a.cover.alt,
        sourceUrl: a.cover.source_url,
        credit: a.cover.credit,
        license: a.cover.license,
        licenseUrl: a.cover.license_url,
      });
      quota--;
      return {
        ok: true,
        patch: {
          is_published: true,
          publication_mode: "original",
          review_status: "published",
          review_reason: null,
          cover_image_url: cover.url,
          published_at: new Date().toISOString(),
        },
      };
    } catch (e) {
      return { ok: false, reason: `foto sin derechos comprobados (${e instanceof Error ? e.message : "error"})` };
    }
  };
  let remaining = 5;
  // Earlier drafts from the inbox are re-verified once (vigencia included) before publishing.
  const { data: waiting } = await db
    .from("articles")
    .select("id, fingerprint, review_reason")
    .eq("is_published", false)
    .eq("review_status", "pending")
    .like("review_reason", "Archivo %")
    .not("review_reason", "like", "%Motivo:%")
    .limit(10);
  if (waiting?.length) {
    const { importDraftRow } = await import("./news-import");
    for (const path of Object.keys(inbox)) {
      let batch;
      try {
        batch = parseNewsImport((await inbox[path]()) as string);
      } catch {
        continue;
      }
      for (const article of batch.articles) {
        const row = await importDraftRow(article, batch.batch_id);
        const hit = waiting.find((w) => w.fingerprint === row.fingerprint);
        if (!hit) continue;
        const check = await verify({ ...article, is_published: true });
        const { data: upd, error } = await db
          .from("articles")
          .update(
            (check.ok
              ? check.patch
              : { review_reason: `${hit.review_reason} Motivo: ${check.reason}` }) as never,
          )
          .eq("id", hit.id)
          .eq("is_published", false)
          .select("id, slug, is_published")
          .single();
        reports.push({
          recheck: article.title,
          ...(error ? { error: error.message } : upd),
          reason: check.ok ? undefined : check.reason,
        });
      }
    }
  }
  for (const path of Object.keys(inbox).sort().reverse().slice(0, 50)) {
    if (!remaining) break;
    try {
      const batch = parseNewsImport((await inbox[path]()) as string);
      // Check all fingerprints so already imported rows don't consume the batch allowance.
      const { importDraftRow } = await import("./news-import");
      const pending = [];
      for (const article of batch.articles) {
        const row = await importDraftRow(article, batch.batch_id);
        const { data, error } = await db
          .from("articles")
          .select("id")
          .eq("fingerprint", row.fingerprint)
          .maybeSingle();
        if (error) throw new Error(error.message);
        if (!data) pending.push(article);
        if (pending.length === remaining) break;
      }
      if (!pending.length) continue;
      remaining -= pending.length;
      const results = await saveImportDrafts(db, { ...batch, articles: pending }, verify);
      reports.push({ batch_id: batch.batch_id, results });
    } catch (error) {
      reports.push({
        file: path.split("/").pop(),
        error: error instanceof Error ? error.message : "Import failed",
      });
    }
  }
  return Response.json(
    { mode: "verified_autopublish", reports },
    { headers: { "Cache-Control": "no-store" } },
  );
}
