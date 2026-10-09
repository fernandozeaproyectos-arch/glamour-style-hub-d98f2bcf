export const EDITORIAL_RUNTIME_VERSION = "pilot-config-v2";

/** Pause flags are not credentials. Unknown/missing configuration stays paused. */
export function editorialRuntimeConfig() {
  const raw = process.env.EDITORIAL_AUTOMATION_PAUSED;
  const pauseState = raw === "true" || raw === "false" ? raw : raw == null ? "missing" : "invalid";
  return {
    runtimeVersion: EDITORIAL_RUNTIME_VERSION,
    pauseState,
    paused: raw !== "false",
    draftsOnly: process.env.EDITORIAL_PUBLISH_VERIFIED !== "true",
  };
}
