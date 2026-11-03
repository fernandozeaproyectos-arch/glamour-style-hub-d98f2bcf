import { beforeEach, expect, mock, test } from "bun:test";
let admin = true,
  username = "glamouryestilo.official",
  stored: Record<string, string> = {};
mock.module("../src/lib/v2/auth.server", () => ({ isAdminRequest: async () => admin }));
mock.module("../src/lib/v2/instagram/db.server", () => ({
  instagramConfig: async () => ({
    instagram_app_id: "123456",
    instagram_app_secret: "fixture-secret",
  }),
  saveInstagramConfig: async (v: Record<string, string>) => {
    stored = v;
  },
}));
mock.module("../src/lib/v2/instagram/meta.server", () => ({
  meta: async () => ({ user_id: "123456", username }),
  tokenRequest: async () => ({
    access_token: "fixture-token",
    expires_in: 5184000,
    user_id: "123456",
  }),
}));
const { connectInstagram, instagramCallback } =
  await import("../src/lib/v2/instagram/oauth.server");
beforeEach(() => {
  admin = true;
  username = "glamouryestilo.official";
  stored = {};
});
test("connecting requires admin and an HttpOnly expiring state cookie", async () => {
  admin = false;
  expect((await connectInstagram()).headers.get("location")).toBe("/admin/login");
  admin = true;
  const r = await connectInstagram();
  expect(r.headers.get("set-cookie")).toContain("HttpOnly");
  expect(r.headers.get("set-cookie")).toContain("Max-Age=600");
  const url = new URL(r.headers.get("location")!);
  expect(url.hostname).toBe("www.instagram.com");
  expect(url.searchParams.get("scope")).toContain("instagram_business_content_publish");
});
test("callbacks reject absent state and the wrong Instagram account without saving credentials", async () => {
  let r = await instagramCallback(
    new Request(
      "https://glamouryestilo.com/api/public/instagram/callback?code=fixture&state=wrong",
    ),
  );
  expect(r.headers.get("location")).toContain("e=state");
  expect(stored).toEqual({});
  username = "another-account";
  r = await instagramCallback(
    new Request(
      "https://glamouryestilo.com/api/public/instagram/callback?code=fixture&state=expected",
      { headers: { cookie: "ge_instagram_oauth=expected" } },
    ),
  );
  expect(r.headers.get("location")).toContain("e=account");
  expect(stored).toEqual({});
});
test("successful authorization enables only the expected account and clears OAuth state", async () => {
  const r = await instagramCallback(
    new Request(
      "https://glamouryestilo.com/api/public/instagram/callback?code=fixture&state=expected",
      { headers: { cookie: "ge_instagram_oauth=expected" } },
    ),
  );
  expect(r.headers.get("location")).toContain("connected=1");
  expect(stored.instagram_username).toBe("glamouryestilo.official");
  expect(stored.instagram_enabled).toBe("true");
  expect(stored.instagram_stories).toBe("true");
  expect(r.headers.get("set-cookie")).toContain("Max-Age=0");
  expect(JSON.stringify(Object.fromEntries(r.headers))).not.toContain("fixture-token");
});
