import { afterEach, expect, test } from "bun:test";
import { githubRead } from "../src/lib/github-news.server";
import { MAX_IMPORT_BYTES, parseNewsImport } from "../src/lib/news-import";

const originalFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = originalFetch; });

test("GitHub download rejects oversized content before parsing", async () => {
  globalThis.fetch = (async () => new Response(" ".repeat(MAX_IMPORT_BYTES + 1))) as typeof fetch;
  await expect(githubRead("contents/newsroom/inbox/invalid.json", true)).rejects.toThrow("2 MB");
});

test("invalid GitHub JSON cannot pass the existing importer", async () => {
  globalThis.fetch = (async () => new Response('{"version":1,"articles":[]}')) as typeof fetch;
  expect(() => parseNewsImport('{"version":1,"articles":[]}')).toThrow();
  const text = await githubRead("contents/newsroom/inbox/invalid.json", true);
  expect(() => parseNewsImport(text)).toThrow();
});

test("GitHub errors preserve status without using private download URLs", async () => {
  globalThis.fetch = (async () => Response.json({ message: "API rate limit exceeded" }, { status: 403 })) as typeof fetch;
  await expect(githubRead("contents/newsroom/inbox")).rejects.toThrow("GitHub HTTP 403: API rate limit exceeded");
});