import { beforeEach, expect, mock, test } from "bun:test";
import type { InstagramJob } from "../src/lib/v2/instagram/types";
let record: InstagramJob | null = null,
  claimed = false,
  mode = "success";
const calls: string[] = [];
const publishCalls: string[] = [];
const config = {
  instagram_enabled: "true",
  instagram_username: "glamouryestilo.official",
  instagram_access_token: "fixture-token",
  instagram_user_id: "123",
  instagram_expires_at: "2099-01-01T00:00:00Z",
  instagram_stories: "true",
};
const article = {
  id: "00000000-0000-4000-8000-000000000001",
  title: "Nueva gira de conciertos",
  lead: "La cantante confirmó las fechas.",
  slug: "gira",
  image_url: "https://example.test/photo.jpg",
  category_id: null,
  ge_categories: { slug: "celebridades" },
};
function table(name: string) {
  let op = "read",
    payload: Record<string, unknown> = {},
    statusFilter = false,
    byArticle = false,
    onlyUncertain = false;
  const q = {
    select() {
      return q;
    },
    eq(key: string, value?: string) {
      if (key === "status" && value === "uncertain") onlyUncertain = true;
      if (key === "article_id") byArticle = true;
      return q;
    },
    in() {
      statusFilter = true;
      return q;
    },
    lte() {
      return q;
    },
    gte() {
      return q;
    },
    not() {
      return q;
    },
    order() {
      return q;
    },
    limit() {
      return q;
    },
    insert(v: Record<string, unknown>) {
      op = "insert";
      payload = v;
      return q;
    },
    update(v: Record<string, unknown>) {
      op = "update";
      payload = v;
      return q;
    },
    single() {
      return finish();
    },
    maybeSingle() {
      return finish();
    },
    then(resolve: (v: unknown) => unknown, reject: (v: unknown) => unknown) {
      return finish().then(resolve, reject);
    },
  };
  async function finish() {
    if (name === "ge_instagram_control") return { data: null, error: null };
    if (name === "ge_articles") return { data: [article], error: null };
    if (op === "insert") {
      record = {
        ...payload,
        id: "job-1",
        feed_state: {},
        story_state: {},
        asset_feed: null,
        asset_story: null,
        status: "pending",
        last_error: null,
        created_at: new Date().toISOString(),
      } as InstagramJob;
      return { data: structuredClone(record), error: null };
    }
    if (op === "update") {
      Object.assign(record!, structuredClone(payload));
      return { data: null, error: null };
    }
    if (onlyUncertain)
      return { data: record?.status === "uncertain" ? [structuredClone(record)] : [], error: null };
    if (byArticle) return { data: record ? { id: record.id } : null, error: null };
    return {
      data:
        record && (!statusFilter || ["pending", "partial"].includes(record.status))
          ? structuredClone(record)
          : null,
      error: null,
    };
  }
  return q;
}
const db = {
  from: table,
  rpc: async () => {
    if (claimed) return { data: false, error: null };
    claimed = true;
    return { data: true, error: null };
  },
  storage: {
    from: () => ({
      upload: async () => ({ error: null }),
      createSignedUrl: async () => ({
        data: { signedUrl: "https://example.test/signed-image" },
        error: null,
      }),
    }),
  },
};
mock.module("../src/lib/v2/instagram/db.server", () => ({
  socialDb: async () => db,
  instagramConfig: async () => config,
  saveInstagramConfig: async () => {},
}));
mock.module("../src/lib/v2/instagram/render.server", () => ({
  photoBytes: async () => new Uint8Array([1]),
  renderInstagramCard: async () => new Uint8Array([1]),
}));
class MetaRejected extends Error {}
mock.module("../src/lib/v2/instagram/meta.server", () => ({
  MetaRejected,
  tokenRequest: async () => ({}),
  meta: async (path: string, _token: string, params?: Record<string, string>) => {
    calls.push(path);
    if (path.endsWith("/media")) {
      if (mode === "story-preparation-rejected" && params?.media_type === "STORIES")
        throw new MetaRejected("Story preparation rejected");
      return { id: params?.media_type === "STORIES" ? "202" : "201" };
    }
    if (path.includes("status_code"))
      return {
        status_code: mode === "reconciled" && path.startsWith("201?") ? "PUBLISHED" : "FINISHED",
      };
    if (path.endsWith("/media_publish")) {
      publishCalls.push(params!.creation_id);
      if (mode === "ambiguous" && params?.creation_id === "201")
        throw new Error("network result unknown");
      if (mode === "story-rejected" && params?.creation_id === "202")
        throw new MetaRejected("Story publishing rejected");
      return { id: params?.creation_id === "202" ? "302" : "301" };
    }
    return { permalink: "https://www.instagram.com/p/test/" };
  },
}));
const { runInstagramCycle } = await import("../src/lib/v2/instagram/cycle.server");
beforeEach(() => {
  record = null;
  claimed = false;
  mode = "success";
  calls.length = 0;
  publishCalls.length = 0;
  config.instagram_stories = "true";
});
test("one edition publishes the post and Story once, records actual IDs and refuses another edition", async () => {
  const result = await runInstagramCycle();
  expect(result.created).toBe(1);
  expect(record!.feed_state.media).toBe("301");
  expect(record!.story_state.media).toBe("302");
  expect(calls.filter((p) => p.endsWith("/media_publish"))).toHaveLength(2);
  expect(
    calls
      .slice(
        0,
        calls.findIndex((p) => p.endsWith("/media_publish")),
      )
      .filter((p) => p.endsWith("/media")),
  ).toHaveLength(2);
  await runInstagramCycle();
  expect(calls.filter((p) => p.endsWith("/media_publish"))).toHaveLength(2);
});
test("an uncertain publication is never repeated blindly; later confirmation is reconciled", async () => {
  mode = "ambiguous";
  await expect(runInstagramCycle()).rejects.toThrow("network result unknown");
  expect(record!.status).toBe("uncertain");
  expect(record!.feed_state.publishing).toBe(true);
  claimed = false;
  mode = "success";
  expect((await runInstagramCycle()).created).toBe(0);
  expect(calls.filter((p) => p.endsWith("/media_publish"))).toHaveLength(2);
  claimed = false;
  mode = "reconciled";
  await runInstagramCycle();
  expect(record!.feed_state.published).toBe(true);
  expect(record!.story_state.published).toBe(true);
  expect(calls.filter((p) => p.endsWith("/media_publish"))).toHaveLength(2);
});
test("a Story preparation failure publishes neither destination", async () => {
  mode = "story-preparation-rejected";
  await expect(runInstagramCycle()).rejects.toThrow("Story preparation rejected");
  expect(publishCalls).toHaveLength(0);
  expect(record!.feed_state.container).toBe("201");
  expect(record!.feed_state.published).not.toBe(true);
});
test("a partial pair retries only the missing Story and preserves the confirmed feed ID", async () => {
  mode = "story-rejected";
  await expect(runInstagramCycle()).rejects.toThrow("Story publishing rejected");
  expect(record!.status).toBe("partial");
  expect(record!.feed_state.media).toBe("301");
  expect(record!.story_state.published).not.toBe(true);
  claimed = false;
  mode = "success";
  await runInstagramCycle();
  expect(record!.status).toBe("published");
  expect(record!.story_state.media).toBe("302");
  expect(publishCalls.filter((id) => id === "201")).toHaveLength(1);
  expect(publishCalls.filter((id) => id === "202")).toHaveLength(2);
});
test("Stories default on, while an explicit owner pause remains respected", async () => {
  config.instagram_stories = "";
  await runInstagramCycle();
  expect(record!.story_state.published).toBe(true);
  record = null;
  claimed = false;
  publishCalls.length = 0;
  config.instagram_stories = "false";
  await runInstagramCycle();
  expect(record!.story_state.published).not.toBe(true);
  expect(publishCalls).toEqual(["201"]);
});
