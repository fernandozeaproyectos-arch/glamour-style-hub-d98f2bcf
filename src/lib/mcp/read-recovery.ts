/** Recover transient read failures. Never repeat mutations or authentication denials. */
export const READ_TOOLS = new Set([
  "get_brand_guidelines",
  "list_recent_articles",
  "get_article",
  "list_agenda",
  "get_agenda_directory",
]);
const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const retryable = (status: number) => [429, 500, 502, 503, 504].includes(status);
export function readRetryFetch(request: typeof fetch = fetch, wait = pause): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const method = (
      init?.method ?? (input instanceof Request ? input.method : "GET")
    ).toUpperCase();
    if (!["GET", "HEAD"].includes(method)) return request(input, init);
    const callerSignal = init?.signal ?? (input instanceof Request ? input.signal : undefined);
    for (let attempt = 0; ; attempt++) {
      try {
        const timeout = AbortSignal.timeout(8000);
        const signal = callerSignal
          ? typeof AbortSignal.any === "function"
            ? AbortSignal.any([callerSignal, timeout])
            : callerSignal
          : timeout;
        const response = await request(input, { ...init, signal });
        if (attempt >= 2 || !retryable(response.status)) return response;
        await response.body?.cancel();
      } catch (error) {
        if (attempt >= 2 || callerSignal?.aborted) throw error;
      }
      await wait(250 * (attempt + 1));
    }
  }) as typeof fetch;
}
async function readOperation(
  request: Request,
  kind: "protocol" | "invoke" | "catalog",
  name?: string,
): Promise<boolean> {
  if (kind === "catalog") return request.method === "GET";
  if (kind === "invoke") return request.method === "POST" && READ_TOOLS.has(name ?? "");
  if (request.method !== "POST") return false;
  // Bound the copied body; do not retain large publishing payloads to classify a read.
  const reader = request.clone().body?.getReader();
  if (!reader) return false;
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const p = await reader.read();
      if (p.done) break;
      size += p.value.length;
      if (size > 32768) return false;
      chunks.push(p.value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    const body = JSON.parse(new TextDecoder().decode(bytes));
    return (
      ["initialize", "tools/list"].includes(body.method) ||
      (body.method === "tools/call" && READ_TOOLS.has(body.params?.name))
    );
  } catch {
    return false;
  } finally {
    void reader.cancel().catch(() => {});
  }
}
export function withMcpReadRecovery<T extends { request: Request; params?: { tool?: string } }>(
  handler: (ctx: T) => Promise<Response>,
  kind: "protocol" | "invoke" | "catalog",
  wait = pause,
) {
  return async (ctx: T): Promise<Response> => {
    const requestId = crypto.randomUUID();
    const read = await readOperation(ctx.request, kind, ctx.params?.tool);
    let response: Response | undefined;
    let attempts = 0;
    for (; attempts < (read ? 3 : 1); attempts++) {
      // Every attempt receives a fresh body. Writes always have exactly one attempt.
      try {
        response = await handler({ ...ctx, request: read ? ctx.request.clone() : ctx.request });
      } catch {
        // An unknown exception is not proof that a mutation failed before committing.
        response = Response.json(
          { error: "MCP request failed", request_id: requestId },
          { status: 500 },
        );
        if (!read || attempts === 2) break;
      }
      if (!read || !retryable(response.status) || attempts === 2) break;
      await response.body?.cancel();
      await wait(350 * (attempts + 1));
    }
    const result = response!;
    const headers = new Headers(result.headers);
    headers.set("x-editorial-request-id", requestId);
    headers.set("x-editorial-attempts", String(attempts + 1));
    headers.set("Cache-Control", "no-store");
    if (result.status >= 400)
      console.warn(
        "[mcp.request]",
        JSON.stringify({
          request_id: requestId,
          route: kind,
          status: result.status,
          attempts: attempts + 1,
          read_only: read,
        }),
      );
    return new Response(result.body, {
      status: result.status,
      statusText: result.statusText,
      headers,
    });
  };
}
