export const EDITORIAL_RUNTIME_VERSION = "licensed-photos-v3";

/** Pause flags are not credentials. Unknown/missing configuration stays paused. */
export function editorialRuntimeConfig() {
  const raw = process.env.EDITORIAL_AUTOMATION_PAUSED;
  const pauseState = raw === "true" || raw === "false" ? raw : raw == null ? "missing" : "invalid";
  return {
    runtimeVersion: EDITORIAL_RUNTIME_VERSION,
    pauseState,
    paused: raw !== "false",
    // User selected writing/review in ChatGPT, not unattended template publishing.
    // Retain the old secret for rollback; it cannot bypass this editorial workflow.
    draftsOnly: true,
    editorialWorkflow: "chatgpt-review",
    realEventPhotosRequired: true,
  };
}
