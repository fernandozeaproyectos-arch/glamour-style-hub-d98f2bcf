import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { sha1 } from "../news-utils";
import type { DraftArticle } from "./types";

/** Existing drafts cannot occupy the collection/photography/publication quota. */
export async function unseenDrafts(drafts: DraftArticle[]): Promise<DraftArticle[]> {
  const unique = [...new Map(drafts.map((draft) => [draft.fingerprintInput, draft])).values()];
  const keyed = await Promise.all(
    unique.map(async (draft) => ({
      draft,
      fingerprints: await Promise.all(
        [...new Set([draft.fingerprintInput, ...(draft.fingerprintAliases ?? [])])].map(sha1),
      ),
    })),
  );
  const existing = new Set<string>();
  const hashes = [...new Set(keyed.flatMap((item) => item.fingerprints))];
  for (let start = 0; start < hashes.length; start += 100) {
    const { data, error } = await supabaseAdmin
      .from("articles")
      .select("fingerprint")
      .in("fingerprint", hashes.slice(start, start + 100));
    if (error) throw new Error("editorial-dedup-read-failed");
    for (const row of data ?? []) existing.add(row.fingerprint);
  }
  return keyed
    .filter((item) => !item.fingerprints.some((hash) => existing.has(hash)))
    .map((item) => item.draft);
}
