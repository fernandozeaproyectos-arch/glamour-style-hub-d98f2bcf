import { expect, test } from "bun:test";
import { readRetryFetch, withMcpReadRecovery } from "../src/lib/mcp/read-recovery";
const wait = async () => {};
const request = (name: string) =>
  new Request("https://glamouryestilo.com/mcp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: { name, arguments: {} },
    }),
  });
test("retries transient Supabase reads without repeating writes", async () => {
  let calls = 0;
  const fetcher = readRetryFetch(
    (async () => new Response(null, { status: ++calls < 3 ? 503 : 200 })) as typeof fetch,
    wait,
  );
  expect((await fetcher("https://project.supabase.co/rest/v1/articles")).status).toBe(200);
  expect(calls).toBe(3);
  calls = 0;
  expect(
    (await fetcher("https://project.supabase.co/rest/v1/articles", { method: "POST", body: "{}" }))
      .status,
  ).toBe(503);
  expect(calls).toBe(1);
});
test("authentication and RLS denials do not loop", async () => {
  for (const code of [401, 403]) {
    let calls = 0;
    const fetcher = readRetryFetch(
      (async () => {
        calls++;
        return new Response(null, { status: code });
      }) as typeof fetch,
      wait,
    );
    expect((await fetcher("https://project.supabase.co/rest/v1/articles")).status).toBe(code);
    expect(calls).toBe(1);
  }
});
test("recovery retries only known read tools with a fresh body", async () => {
  let calls = 0;
  const handler = withMcpReadRecovery(
    async ({ request }: { request: Request }) => {
      expect((await request.json()).params.name).toBe("get_brand_guidelines");
      return Response.json({ ok: true }, { status: ++calls === 1 ? 500 : 200 });
    },
    "protocol",
    wait,
  );
  const response = await handler({ request: request("get_brand_guidelines") });
  expect(response.status).toBe(200);
  expect(calls).toBe(2);
  expect(response.headers.get("x-editorial-attempts")).toBe("2");
  expect(response.headers.get("x-editorial-request-id")).toMatch(/^[a-f0-9-]{36}$/);
});
test("publish/update/Instagram calls are never automatically replayed", async () => {
  for (const name of [
    "publish_article",
    "update_article",
    "publish_to_instagram",
    "upsert_agenda_event",
  ]) {
    let calls = 0;
    const handler = withMcpReadRecovery(
      async ({ request }: { request: Request }) => {
        calls++;
        await request.json();
        return Response.json({ error: "failed" }, { status: 503 });
      },
      "protocol",
      wait,
    );
    expect((await handler({ request: request(name) })).status).toBe(503);
    expect(calls).toBe(1);
  }
});
test("REST read recovery is bounded; persistent errors remain visible with trace ID", async () => {
  let calls = 0;
  const handler = withMcpReadRecovery(
    async () => {
      calls++;
      return Response.json({ error: "internal error" }, { status: 500 });
    },
    "invoke",
    wait,
  );
  const result = await handler({
    request: new Request("https://glamouryestilo.com/.mcp/invoke-tool/list_recent_articles", {
      method: "POST",
      body: "{}",
    }),
    params: { tool: "list_recent_articles" },
  });
  expect(result.status).toBe(500);
  expect(calls).toBe(3);
  expect(result.headers.get("x-editorial-attempts")).toBe("3");
  expect(result.headers.get("Cache-Control")).toBe("no-store");
});
test("unknown exceptions on mutations remain a single attempt", async () => {
  let calls = 0;
  const handler = withMcpReadRecovery(
    async () => {
      calls++;
      throw Error("internal private information");
    },
    "protocol",
    wait,
  );
  const response = await handler({ request: request("publish_article") });
  expect(calls).toBe(1);
  expect(await response.text()).not.toContain("private information");
});
