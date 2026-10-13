import { sameSourceOrigin } from "../policy";

/** Follow only public HTTPS redirects within the configured source origin. */
export async function fetchSource(
  url: string,
  init: RequestInit,
  request: typeof fetch = fetch,
): Promise<Response> {
  if (!sameSourceOrigin(url, url)) throw new Error("unsafe-source-url");
  let current = url;
  for (let hops = 0; hops <= 3; hops++) {
    const response = await request(current, { ...init, redirect: "manual" });
    if (![301, 302, 303, 307, 308].includes(response.status)) return response;
    const location = response.headers.get("location");
    await response.body?.cancel();
    if (!location) throw new Error("redirect-without-location");
    const target = new URL(location, current).href;
    if (!sameSourceOrigin(target, url)) throw new Error("redirect-outside-source");
    current = target;
  }
  throw new Error("too-many-redirects");
}

/** Only known error categories/codes; never include raw messages or credentials. */
export function sourceFailure(error: unknown): string {
  const known = new Set([
    "unsafe-source-url",
    "redirect-without-location",
    "redirect-outside-source",
    "too-many-redirects",
    "rss-too-large",
    "invalid-xml",
    "not-rss-or-atom",
  ]);
  if (error instanceof Error && known.has(error.message)) return error.message;
  if (error instanceof Error && ["TimeoutError", "AbortError"].includes(error.name))
    return "timeout";
  const cause = (error as { cause?: { code?: string } } | null)?.cause;
  const code = cause?.code;
  if (code && /^(?:E[A-Z_]+|UND_ERR_[A-Z_]+|CERT_[A-Z_]+|DEPTH_ZERO_SELF_SIGNED_CERT)$/.test(code))
    return code;
  return "network-or-runtime-error";
}
