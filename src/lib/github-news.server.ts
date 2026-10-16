import { MAX_IMPORT_BYTES, parseNewsImport } from "./news-import";
import { saveImportDrafts } from "./news-import.server";
import type { supabaseAdmin } from "@/integrations/supabase/client.server";

const REPO = "repos/fernandozeaproyectos-arch/glamour-style-hub-d98f2bcf";
const BRANCH = "codex/editorial-verificado-20261008";
const FOLDER = "newsroom/inbox/";

export async function githubRead(path: string, raw = false): Promise<string> {
  const appKey = process.env.LOVABLE_API_KEY;
  const githubKey = process.env.GITHUB_API_KEY;
  if (!appKey || !githubKey) throw new Error("GitHub connection not configured");
  const response = await fetch(`https://connector-gateway.lovable.dev/github/${REPO}/${path}`, {
    headers: {
      Authorization: `Bearer ${appKey}`, "X-Connection-Api-Key": githubKey,
      Accept: raw ? "application/vnd.github.raw+json" : "application/vnd.github+json",
    }, signal: AbortSignal.timeout(15000), redirect: "manual",
  });
  if (!response.ok) {
    // GitHub error messages only: never log bodies containing private download tokens.
    const body = await response.json().catch(() => ({})) as { message?: string; error?: string };
    throw new Error(`GitHub HTTP ${response.status}: ${String(body.message ?? body.error ?? "request rejected").slice(0, 300)}`);
  }
  const reader = response.body?.getReader();
  if (!reader) throw new Error("GitHub empty response");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_IMPORT_BYTES) throw new Error("GitHub file exceeds 2 MB");
      chunks.push(value);
    }
  } finally { await reader.cancel(); }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
  return new TextDecoder().decode(bytes);
}

export async function receiveGithubNews(db: typeof supabaseAdmin) {
  const commit = JSON.parse(await githubRead(`commits/${encodeURIComponent(BRANCH)}`)) as { sha: string };
  if (!/^[a-f0-9]{40}$/.test(commit.sha)) throw new Error("Invalid GitHub commit");
  const listing = JSON.parse(await githubRead(`contents/newsroom/inbox?ref=${commit.sha}`)) as {
    type: string; path: string; sha: string; size: number;
  }[];
  if (!Array.isArray(listing)) throw new Error("GitHub inbox is not a directory");
  const files = listing.filter((f) => f.type === "file" &&
    /^newsroom\/inbox\/[^/]+\.json$/.test(f.path) && /^[a-f0-9]{40}$/.test(f.sha))
    .sort((a, b) => b.path.localeCompare(a.path));
  const reports: Record<string, unknown>[] = [];
  let remaining = 5;
  let attemptedFiles = 0;
  for (const file of files) {
    if (remaining <= 0 || attemptedFiles >= 5) break;
    const token = crypto.randomUUID();
    const { data: receiptId, error: claimError } = await db.rpc("claim_github_news_receipt", {
      p_path: file.path, p_blob: file.sha, p_commit: commit.sha, p_token: token,
    });
    if (claimError) throw new Error(claimError.message);
    if (!receiptId) continue;
    attemptedFiles++;
    let finished = false;
    try {
      if (file.size > MAX_IMPORT_BYTES) throw new Error("El archivo supera 2 MB");
      const batch = parseNewsImport(await githubRead(`contents/${file.path}?ref=${commit.sha}`, true));
      // Validate the entire file before any insertion, regardless of requested publication.
      const { importDraftRow } = await import("./news-import");
      const pending = [];
      const duplicates = [];
      for (const article of batch.articles) {
        const row = await importDraftRow(article, batch.batch_id);
        const { data, error } = await db.from("articles").select("id")
          .eq("fingerprint", row.fingerprint).maybeSingle();
        if (error) throw new Error(error.message);
        if (data) duplicates.push({ title: article.title, status: "duplicate", id: data.id });
        else pending.push(article);
      }
      const selected = pending.slice(0, remaining);
      const created = selected.length ? await saveImportDrafts(db, { ...batch, articles: selected }) : [];
      remaining -= selected.length;
      const failed = created.some((r) => r.status === "error");
      const partial = pending.length > selected.length;
      const results = [...duplicates, ...created];
      const status = failed ? "error" : partial ? "pending" : "complete";
      const { error } = await db.from("github_news_receipts").update({
        batch_id: batch.batch_id, status, results,
        error: failed ? "Article insertion failed; see results" : null,
        ...(failed ? { attempts: (await receiptAttempts(db, receiptId)) + 1 } : {}),
        lease_until: null, lease_token: null, updated_at: new Date().toISOString(),
      }).eq("id", receiptId).eq("lease_token", token);
      if (error) throw new Error(error.message);
      finished = true;
      reports.push({ file: file.path.slice(FOLDER.length), commit: commit.sha, batch_id: batch.batch_id, status, results });
    } catch (e) {
      const reason = e instanceof Error ? e.message.slice(0, 1000) : "Import failed";
      const attempts = (await receiptAttempts(db, receiptId)) + 1;
      const { error } = await db.from("github_news_receipts").update({
        attempts, status: attempts >= 3 ? "blocked" : "error", error: reason,
        lease_until: null, lease_token: null, updated_at: new Date().toISOString(),
      }).eq("id", receiptId).eq("lease_token", token);
      if (error) throw new Error(`Receipt logging failed: ${error.message}`);
      finished = true;
      reports.push({ file: file.path.slice(FOLDER.length), commit: commit.sha, error: reason, attempts });
    } finally {
      if (!finished) {
        // A lost lease expires; unique article fingerprints still prevent duplicate insertion.
      }
    }
  }
  const { data: history, error } = await db.from("github_news_receipts")
    .select("id,file_path,commit_sha,batch_id,status,attempts,results,error,received_at")
    .order("updated_at", { ascending: false }).limit(50);
  if (error) throw new Error(error.message);
  return { mode: "github_private_drafts", commit: commit.sha, reports, history };
}

async function receiptAttempts(db: typeof supabaseAdmin, id: string) {
  const { data, error } = await db.from("github_news_receipts").select("attempts").eq("id", id).single();
  if (error) throw new Error(error.message);
  return data.attempts;
}