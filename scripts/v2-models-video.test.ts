import { beforeEach, expect, mock, test } from "bun:test";
const limit = 2 * 1024 * 1024 * 1024;
let actualSize = limit,
  bucketLimit = limit,
  claims = 0;
const priorPassword = process.env.ADMIN_PASSWORD;
process.env.ADMIN_PASSWORD = "video-test-fixture";
mock.module("../src/lib/v2/db.server", () => ({
  dbWrite: async () => ({
    rpc: async () => {
      claims++;
      return { data: true, error: null };
    },
    storage: {
      getBucket: async () => ({ data: { file_size_limit: bucketLimit }, error: null }),
      from: () => ({
        createSignedUploadUrl: async () => ({
          data: { token: "signed-upload-fixture" },
          error: null,
        }),
        info: async () => ({
          data: { metadata: { size: actualSize, mimetype: "video/quicktime" } },
          error: null,
        }),
        createSignedUrl: async () => ({
          data: { signedUrl: "https://storage.example.test/video" },
          error: null,
        }),
      }),
    },
  }),
}));
const { prepareVideo, readVideoReceipt, confirmVideo } =
  await import("../src/lib/v2/talent/video.server");
const { MAX_MODEL_VIDEO_BYTES } = await import("../src/lib/v2/talent/video-limits");
const prefix = "00000018667479707174202000000000";
function request(size = limit) {
  return new Request("https://glamouryestilo.com/api/public/modelos-video", {
    method: "POST",
    headers: { origin: "https://glamouryestilo.com", "content-type": "application/json" },
    body: JSON.stringify({ email: "test@example.com", size, type: "video/quicktime", prefix }),
  });
}
beforeEach(() => {
  bucketLimit = limit;
  actualSize = limit;
  claims = 0;
});
test("authorizes a private 2GB MOV upload without sending the file through the website", async () => {
  const r = await prepareVideo(request());
  expect(r.status).toBe(200);
  const result = await r.json();
  expect(result.token).toBe("signed-upload-fixture");
  expect((await readVideoReceipt(result.receipt, "test@example.com")).size).toBe(
    MAX_MODEL_VIDEO_BYTES,
  );
  expect(claims).toBe(1);
  expect(JSON.stringify(result)).not.toContain("video-test-fixture");
});
test("rejects oversize files, wrong origin and storage that is still capped", async () => {
  expect((await prepareVideo(request(limit + 1))).status).toBe(400);
  expect(claims).toBe(0);
  bucketLimit = 25 * 1024 * 1024;
  expect((await prepareVideo(request())).status).toBe(503);
  const wrong = new Request(request(), { headers: { origin: "https://other.example" } });
  expect((await prepareVideo(wrong)).status).toBe(403);
});
test("receipts cannot be changed or attached to another contact", async () => {
  const r = await (await prepareVideo(request())).json();
  await expect(readVideoReceipt(r.receipt + "bad", "test@example.com")).rejects.toThrow("válida");
  await expect(readVideoReceipt(r.receipt, "other@example.com")).rejects.toThrow("corresponde");
});
test("finalization verifies stored size, type and actual file header", async () => {
  const r = await (await prepareVideo(request())).json();
  const original = globalThis.fetch;
  try {
    globalThis.fetch = mock(async (_url: unknown, init?: RequestInit) => {
      expect((init?.headers as Record<string, string>).Range).toBe("bytes=0-15");
      return new Response(new Uint8Array(prefix.match(/../g)!.map((h) => parseInt(h, 16))), {
        status: 206,
      });
    }) as unknown as typeof fetch;
    expect(await confirmVideo(r.receipt, "test@example.com")).toMatch(/^videos\//);
    actualSize = 10;
    await expect(confirmVideo(r.receipt, "test@example.com")).rejects.toThrow("terminó");
  } finally {
    globalThis.fetch = original;
  }
});
process.on("exit", () => {
  if (priorPassword === undefined) delete process.env.ADMIN_PASSWORD;
  else process.env.ADMIN_PASSWORD = priorPassword;
});
