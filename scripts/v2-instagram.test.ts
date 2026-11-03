import { afterEach, expect, test } from "bun:test";
import { readFile } from "node:fs/promises";
import { parse } from "opentype.js";
import { encode, decode } from "jpeg-js";
import { instagramCaption } from "../src/lib/v2/instagram/caption";
import { photoBytes, renderInstagramCard } from "../src/lib/v2/instagram/render.server";
import { meta, MetaRejected } from "../src/lib/v2/instagram/meta.server";
const nativeFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = nativeFetch;
});

test("verified news covers can come from a public external CDN instead of our website", async () => {
  const image = encode({ width: 1, height: 1, data: new Uint8Array([90, 60, 30, 255]) }, 90).data;
  let requested = "";
  globalThis.fetch = Object.assign(
    async (input: RequestInfo | URL) => {
      requested = String(input);
      return new Response(image, { headers: { "content-type": "image/jpeg" } });
    },
    { preconnect: nativeFetch.preconnect },
  ) as typeof fetch;
  const bytes = await photoBytes("https://cdn.example.org/verified-article-cover.jpg");
  expect(requested).toBe("https://cdn.example.org/verified-article-cover.jpg");
  expect(decode(bytes).width).toBe(1);
});
test("external cover support still rejects foreign redirects, private URLs and non-images", async () => {
  globalThis.fetch = Object.assign(
    async () =>
      new Response(null, {
        status: 302,
        headers: { location: "https://other.example.org/cover.jpg" },
      }),
    { preconnect: nativeFetch.preconnect },
  ) as typeof fetch;
  await expect(photoBytes("https://cdn.example.org/cover.jpg")).rejects.toThrow(
    "cross-origin-redirect",
  );
  await expect(photoBytes("http://127.0.0.1/cover.jpg")).rejects.toThrow("unsafe-url");
  globalThis.fetch = Object.assign(
    async () => new Response("not a photo", { headers: { "content-type": "text/html" } }),
    { preconnect: nativeFetch.preconnect },
  ) as typeof fetch;
  await expect(photoBytes("https://cdn.example.org/cover.jpg")).rejects.toThrow("JPEG o PNG");
});

test("captions contain only topic-related hashtags and stay inside Instagram limits", () => {
  const caption = instagramCaption(
    {
      title: "Una cantante anuncia una gira de conciertos",
      lead: "El nuevo disco llegará en noviembre.",
      slug: "cantante-gira",
    },
    "celebridades",
  );
  expect(caption).toContain("#Conciertos");
  expect(caption).toContain("#Musica");
  expect(caption).not.toContain("#Gastronomia");
  expect(caption.match(/#[\p{L}\p{N}]+/gu)!.length).toBeLessThanOrEqual(5);
  expect(caption.length).toBeLessThanOrEqual(2200);
});

test("cards have exact feed/story dimensions and contain all four edges of the photo", async () => {
  const input = new Uint8Array(400 * 200 * 4);
  for (let y = 0; y < 200; y++)
    for (let x = 0; x < 400; x++) {
      const i = (y * 400 + x) * 4;
      input[i] = x < 200 ? 220 : 15;
      input[i + 1] = y < 100 ? 220 : 15;
      input[i + 2] = 100;
      input[i + 3] = 255;
    }
  const jpeg = encode({ width: 400, height: 200, data: input }, 100).data;
  const fontData = await readFile("public/fonts/CormorantGaramond.ttf");
  const font = parse(
    fontData.buffer.slice(fontData.byteOffset, fontData.byteOffset + fontData.byteLength),
  );
  for (const kind of ["feed", "story"] as const) {
    const result = decode(
      await renderInstagramCard(
        jpeg,
        "Gloria Trevi anuncia nuevas fechas de su gira en México",
        kind,
        font,
      ),
      { useTArray: true },
    );
    expect(result.width).toBe(1080);
    expect(result.height).toBe(kind === "feed" ? 1350 : 1920);
    const photoHeight = kind === "feed" ? 700 : 1080,
      top = Math.floor((photoHeight - 540) / 2);
    const color = (x: number, y: number) =>
      Array.from(result.data.slice((y * 1080 + x) * 4, (y * 1080 + x) * 4 + 3));
    expect(color(5, top + 5)[0]).toBeGreaterThan(180);
    expect(color(1074, top + 5)[0]).toBeLessThan(50);
    expect(color(5, top + 534)[1]).toBeLessThan(50);
    expect(color(1074, top + 534)[1]).toBeLessThan(50);
  }
}, 20000);

test("Meta receives the access token only in Authorization and errors never expose it", async () => {
  const token = "fixture-sensitive-token";
  let urlSeen = "",
    auth = "";
  const transport = (async (url: RequestInfo | URL, init?: RequestInit) => {
    urlSeen = String(url);
    auth = new Headers(init?.headers).get("Authorization") || "";
    return Response.json({ error: { code: 190, message: token } }, { status: 400 });
  }) as typeof fetch;
  await expect(
    meta("123/media", token, { image_url: "https://example.test/image.jpg" }, transport),
  ).rejects.toBeInstanceOf(MetaRejected);
  expect(urlSeen).not.toContain(token);
  expect(auth).toBe("Bearer " + token);
});
