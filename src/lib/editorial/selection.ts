import { editorialPriority, enforceFocusQuota } from "./focus";
import { publicationReviewReason } from "./policy";
import type { DraftArticle } from "./types";

export function selectCycleDrafts(drafts: DraftArticle[]): DraftArticle[] {
  const unique = [...new Map(drafts.map((d) => [d.fingerprintInput, d])).values()];
  const ready = unique.filter((d) => !publicationReviewReason(d));
  const review = unique.filter((d) => !!publicationReviewReason(d));
  // Pending topics cannot consume the quota reserved for verified publications.
  return [
    ...enforceFocusQuota(ready, 10),
    ...review.sort((a, b) => editorialPriority(a) - editorialPriority(b)).slice(0, 10),
  ];
}
