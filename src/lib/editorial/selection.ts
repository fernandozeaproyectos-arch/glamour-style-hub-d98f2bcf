import { editorialPriority, enforceFocusQuota } from "./focus";
import { publicationReviewReason } from "./policy";
import type { DraftArticle } from "./types";

/** Round robin within geographic priority, rather than filling from one feed. */
export function diverseSourceOrder(drafts: DraftArticle[]): DraftArticle[] {
  const groups = new Map<number, Map<string, DraftArticle[]>>();
  for (const draft of drafts) {
    const priority = editorialPriority(draft);
    const region = Math.floor(priority / 10);
    if (!groups.has(region)) groups.set(region, new Map());
    const sources = groups.get(region)!;
    if (!sources.has(draft.sourceName)) sources.set(draft.sourceName, []);
    sources.get(draft.sourceName)!.push(draft);
  }
  const result: DraftArticle[] = [];
  for (const [, sources] of [...groups].sort(([a], [b]) => a - b)) {
    const queues = [...sources.values()].map((items) =>
      items.sort((a, b) => editorialPriority(a) - editorialPriority(b)),
    );
    while (queues.some((queue) => queue.length)) {
      for (const queue of queues) {
        const draft = queue.shift();
        if (draft) result.push(draft);
      }
    }
  }
  return result;
}

export function selectCycleDrafts(drafts: DraftArticle[]): DraftArticle[] {
  const unique = [...new Map(drafts.map((d) => [d.fingerprintInput, d])).values()];
  const ready = diverseSourceOrder(unique.filter((d) => !publicationReviewReason(d)));
  const review = diverseSourceOrder(unique.filter((d) => !!publicationReviewReason(d)));
  // Pending topics cannot consume the quota reserved for verified publications.
  return [...enforceFocusQuota(ready, 10, true), ...review.slice(0, 10)];
}
