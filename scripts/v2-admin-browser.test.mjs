/** Run against a local production build with a test-only ADMIN_PASSWORD. Never uses a production credential. */
import assert from "node:assert/strict";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright-core");
const origin = process.env.ADMIN_TEST_ORIGIN || "http://127.0.0.1:5297";
if (!["127.0.0.1", "localhost"].includes(new URL(origin).hostname))
  throw new Error("Use a local test server only");
const password = process.env.ADMIN_TEST_PASSWORD;
if (!password) throw new Error("Set ADMIN_TEST_PASSWORD for the local test server");
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.CHROMIUM_EXECUTABLE || "/usr/bin/chromium",
  args: ["--no-sandbox"],
});
async function context(options = {}) {
  const ctx = await browser.newContext(options);
  await ctx.route("**/*", (route) =>
    new URL(route.request().url()).origin === origin ? route.continue() : route.abort(),
  );
  return ctx;
}
try {
  // Native POST -> 303 -> dashboard; a reload retains the signed cookie.
  const normal = await context();
  const page = await normal.newPage();
  await page.goto(origin + "/admin/login");
  await page.locator("input[name=password]").fill(password);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await page.getByRole("heading", { name: "Panel de control", exact: true }).waitFor();
  assert.equal(new URL(page.url()).pathname, "/admin");
  const cookie = (await normal.cookies()).find((c) => c.name === "ge_admin");
  assert.equal(cookie?.httpOnly, true);
  assert.notEqual(cookie.value, "1");
  await page.reload();
  await page.getByRole("heading", { name: "Panel de control", exact: true }).waitFor();
  await normal.close();
  // Cookies refused by the browser cause a visible diagnostic, never a silent loop.
  const blocked = await context();
  const blockedPage = await blocked.newPage();
  await blockedPage.route(origin + "/api/public/admin-login", async (route) => {
    const response = await route.fetch({ maxRedirects: 0 });
    const headers = response.headers();
    delete headers["set-cookie"];
    await blocked.clearCookies({ name: "ge_admin" });
    await route.fulfill({ response, headers });
  });
  await blockedPage.goto(origin + "/admin/login");
  await blockedPage.locator("input[name=password]").fill(password);
  await blockedPage.getByRole("button", { name: "Entrar", exact: true }).click();
  await blockedPage.getByRole("alert").waitFor();
  assert.match(await blockedPage.getByRole("alert").innerText(), /no conservó la sesión/);
  assert.equal(new URL(blockedPage.url()).pathname, "/admin/login");
  await blocked.close();
  // Authentication remains usable without client JavaScript.
  const nojs = await context({ javaScriptEnabled: false });
  const fallback = await nojs.newPage();
  await fallback.goto(origin + "/admin/login");
  await fallback.locator("input[name=password]").fill(password);
  await fallback.locator("input[name=password]").press("Enter");
  await fallback.getByRole("heading", { name: "Panel de control", exact: true }).waitFor();
  await nojs.close();
  // Previews get a top-level sign-in link rather than an unusable embedded form.
  const embedded = await context();
  const framePage = await embedded.newPage();
  await framePage.route(origin + "/test-frame", (route) =>
    route.fulfill({ contentType: "text/html", body: '<iframe src="/admin/login"></iframe>' }),
  );
  await framePage.goto(origin + "/test-frame");
  const frame = framePage.frameLocator("iframe");
  const link = frame.getByRole("link", { name: "Abrir acceso seguro" });
  await link.waitFor();
  assert.equal(await link.getAttribute("target"), "_blank");
  assert.equal(await link.getAttribute("href"), "https://glamouryestilo.com/admin/login");
  assert.equal(await frame.locator("input[name=password]").count(), 0);
  await embedded.close();
  console.log(
    "PASS: native login reaches dashboard and survives reload; blocked cookies show an error; no-JavaScript login works; previews open independent sign-in.",
  );
} finally {
  await browser.close();
}
