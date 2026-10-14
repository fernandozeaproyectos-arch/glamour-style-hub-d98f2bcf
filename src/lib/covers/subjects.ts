import { normalizedSubject } from "../editorial/photo-policy";
/** Only names explicitly present in BOTH the article and its authored metadata. */
export function articlePhotoSubjects(title: string, alt: string, tags: string[] = []): string[] {
  const prefix = alt
    .replace(/^(?:fotograf[ií]a|foto|imagen)(?: de archivo)? de\s+/i, "")
    .split(/\s+(?:durante|tocando|cantando|actuando|posando|presentando|en)\s+|[,;]|\.\s/)[0]
    .trim();
  const text = ` ${normalizedSubject(title)} `;
  return [
    ...new Set(
      [prefix, ...tags].filter(
        (name) =>
          name.length >= 3 && name.length <= 100 && text.includes(` ${normalizedSubject(name)} `),
      ),
    ),
  ].slice(0, 2);
}
