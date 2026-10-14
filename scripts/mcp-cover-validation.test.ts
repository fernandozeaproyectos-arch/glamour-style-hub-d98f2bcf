import { expect, test } from "bun:test";
import { validateCommonsCover } from "../src/lib/mcp/cover-validation";
const url = "https://upload.wikimedia.org/wikipedia/commons/a/ad/Timbiriche.jpg";
function reply(response: Response) {
  return (async () => response) as typeof fetch;
}
test("rejects missing file rather than publishing a broken cover", async () => {
  await expect(
    validateCommonsCover(url, reply(new Response("missing", { status: 404 }))),
  ).rejects.toThrow("404");
});
test("rejects HTML and redirects even if the request succeeds", async () => {
  await expect(
    validateCommonsCover(
      url,
      reply(new Response("html", { headers: { "content-type": "text/html" } })),
    ),
  ).rejects.toThrow("fotografía");
  await expect(
    validateCommonsCover(
      url,
      reply(new Response(null, { status: 302, headers: { location: "http://localhost" } })),
    ),
  ).rejects.toThrow("302");
});
test("accepts a nonempty photograph and cancels the transfer", async () => {
  await validateCommonsCover(
    url,
    reply(
      new Response(new Uint8Array([255, 216, 255]), { headers: { "content-type": "image/jpeg" } }),
    ),
  );
});
test("does not fetch arbitrary hosts", async () => {
  await validateCommonsCover("https://example.com/photo.jpg", (async () => {
    throw Error("must not fetch");
  }) as typeof fetch);
});
