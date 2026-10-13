import type { DraftArticle } from "./types";
import { escapeHtml, publicHttpsUrl } from "./policy";

const normalized = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/** Consolidate only when primary sources agree on all four event facts. */
export function corroborateEvents(drafts: DraftArticle[]): DraftArticle[] {
  const groups = new Map<string, DraftArticle[]>();
  for (const draft of drafts) {
    const f = draft.eventFacts;
    const eligible =
      f &&
      draft.sourceType === "official" &&
      draft.evidence?.kind === "structured_event" &&
      !draft.reviewReason &&
      publicHttpsUrl(draft.sourceUrl);
    const key = eligible
      ? JSON.stringify([normalized(f.name), f.date, normalized(f.city), normalized(f.venue)])
      : draft.fingerprintInput;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(draft);
  }
  return [...groups.values()].map((group) => {
    const draft = group[0];
    if (group.length === 1) return draft;
    const sources = [
      ...new Map(
        group
          .filter((d) => publicHttpsUrl(d.sourceUrl))
          .map((d) => [new URL(d.sourceUrl).origin, { name: d.sourceName, url: d.sourceUrl }]),
      ).values(),
    ];
    const aliases = [
      ...new Set(group.flatMap((d) => [d.fingerprintInput, ...(d.fingerprintAliases ?? [])])),
    ];
    if (sources.length < 2) return { ...draft, fingerprintAliases: aliases };
    const references = sources
      .map(
        (source) =>
          `<li><a href="${escapeHtml(source.url)}" rel="noopener" target="_blank">${escapeHtml(source.name)}</a></li>`,
      )
      .join("");
    return {
      ...draft,
      fingerprintAliases: aliases,
      supportingSources: sources,
      contentHtml: `${draft.contentHtml}\n<h2>Fuentes del anuncio</h2><p>Los datos de fecha, sede y ciudad coinciden en los siguientes anuncios oficiales:</p><ul>${references}</ul>`,
    };
  });
}
