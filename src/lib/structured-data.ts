/** Escape the HTML parser boundary while preserving valid JSON and the original text. */
export function serializeStructuredData(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
