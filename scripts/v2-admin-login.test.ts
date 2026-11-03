import { afterAll, expect, test } from "bun:test";
import { handleAdminLogin } from "../src/lib/v2/admin-login.server";
import { adminCookieValue, verifyAdminCookie } from "../src/lib/v2/auth.server";

const previous = process.env.ADMIN_PASSWORD;
process.env.ADMIN_PASSWORD = "local-auth-test-only-not-a-production-password";
afterAll(() => {
  if (previous === undefined) delete process.env.ADMIN_PASSWORD;
  else process.env.ADMIN_PASSWORD = previous;
});
function request(
  password: string,
  json = true,
  url = "https://example.test/api/public/admin-login",
) {
  return new Request(url, {
    method: "POST",
    headers: json ? { Accept: "application/json" } : {},
    body: new URLSearchParams({ password }),
  });
}

test("valid login returns an authenticated, private session without reflecting the password", async () => {
  const response = await handleAdminLogin(request(process.env.ADMIN_PASSWORD!));
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ ok: true });
  const cookie = response.headers.get("set-cookie")!;
  expect(cookie).toContain("HttpOnly");
  expect(cookie).toContain("SameSite=Lax");
  expect(cookie).toContain("; Secure");
  expect(cookie).not.toContain(process.env.ADMIN_PASSWORD!);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(await verifyAdminCookie(cookie.split(";")[0])).toBe(true);
});

test("wrong and empty passwords are rejected with visible errors and no cookie", async () => {
  for (const password of ["wrong", ""]) {
    const r = await handleAdminLogin(request(password));
    expect(r.status).toBe(401);
    expect((await r.json()).ok).toBe(false);
    expect(r.headers.get("set-cookie")).toBeNull();
  }
});

test("no-JavaScript form submissions keep working with relative redirects", async () => {
  const ok = await handleAdminLogin(request(process.env.ADMIN_PASSWORD!, false));
  expect(ok.status).toBe(303);
  expect(ok.headers.get("location")).toBe("/admin?session=check");
  const bad = await handleAdminLogin(request("wrong", false));
  expect(bad.headers.get("location")).toBe("/admin/login?e=1");
});

test("old cookies cannot shadow signed cookies; similarly named and tampered cookies never authenticate", async () => {
  const signed = await adminCookieValue();
  expect(await verifyAdminCookie(`ge_admin=1; ge_admin=${signed}`)).toBe(true);
  expect(await verifyAdminCookie(`other_ge_admin=${signed}`)).toBe(false);
  expect(await verifyAdminCookie("ge_admin=1")).toBe(false);
  expect(await verifyAdminCookie(`ge_admin=${signed}x`)).toBe(false);
});

test("missing server configuration is reported explicitly and never permits access", async () => {
  const current = process.env.ADMIN_PASSWORD;
  delete process.env.ADMIN_PASSWORD;
  try {
    const r = await handleAdminLogin(request("anything"));
    expect(r.status).toBe(503);
    expect((await r.json()).error).toContain("ADMIN_PASSWORD");
    expect(await verifyAdminCookie("ge_admin=1")).toBe(false);
  } finally {
    process.env.ADMIN_PASSWORD = current;
  }
});
