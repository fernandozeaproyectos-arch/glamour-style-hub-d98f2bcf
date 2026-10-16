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
  let remaining = 5;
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
      const results = await saveImportDrafts(db, { ...batch, articles: pending });
      reports.push({ batch_id: batch.batch_id, results });
    } catch (error) {
      reports.push({
        file: path.split("/").pop(),
        error: error instanceof Error ? error.message : "Import failed",
      });
    }
  }
  return Response.json(
    { mode: "drafts_only", reports },
    { headers: { "Cache-Control": "no-store" } },
  );
}
