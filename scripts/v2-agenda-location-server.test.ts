import { expect, mock, test } from "bun:test";
let request = new Request("https://glamouryestilo.com/");
const headers = new Headers();
mock.module("@tanstack/react-start/server", () => ({
  getRequest: () => request,
  setResponseHeader: (name: string, value: string) => headers.set(name, value),
}));
const { areaFromRequest, prepareVisitorRequest, currentVisitorArea } =
  await import("../src/lib/v2/agenda/location.server");
test("Cloudflare native geodata survives request reconstruction, without storing or returning IPs", () => {
  const original = new Request("https://glamouryestilo.com/agenda", {
    headers: { "CF-Connecting-IP": "192.0.2.10" },
  });
  Object.defineProperty(original, "cf", {
    value: { country: "MX", city: "Zapopan", latitude: "20.7", longitude: "-103.4" },
  });
  const prepared = prepareVisitorRequest(original);
  expect(areaFromRequest(prepared)?.city).toBe("Guadalajara");
  expect(prepared.headers.get("x-ge-visitor-area")).not.toContain("192.0.2.10");
});
test("visitor-supplied internal location is replaced and unknown locations stay unknown", () => {
  const forged = new Request("https://glamouryestilo.com/", {
    headers: { "x-ge-visitor-area": '{"country":"CO","city":"Bogotá"}' },
  });
  expect(areaFromRequest(prepareVisitorRequest(forged))).toBeNull();
  expect(
    areaFromRequest(
      new Request("https://glamouryestilo.com/", {
        headers: { "x-vercel-ip-country": "US", "x-vercel-ip-city": "New%20York" },
      }),
    )?.city,
  ).toBe("Nueva York");
});
test("proxied POST requests keep method, authorization and streaming body intact", async () => {
  const native = new Request("https://glamouryestilo.com/api/public/hooks/agenda", {
    method: "POST",
    headers: { authorization: "Bearer fixture-only", "content-type": "application/json" },
    body: '{"test":true}',
  });
  const proxied = new Proxy(native, {
    get: (target, property) => Reflect.get(target, property, target),
  });
  const prepared = prepareVisitorRequest(proxied);
  expect(prepared.method).toBe("POST");
  expect(prepared.headers.get("authorization")).toBe("Bearer fixture-only");
  expect(await prepared.text()).toBe('{"test":true}');
});
test("personalized server function data cannot enter a shared CDN cache", () => {
  request = new Request("https://glamouryestilo.com/", {
    headers: { "cf-ipcountry": "CO", "cf-ipcity": "Bogotá" },
  });
  expect(currentVisitorArea()?.city).toBe("Bogotá");
  expect(headers.get("cache-control")).toBe("private, no-store");
  expect(headers.get("cdn-cache-control")).toBe("no-store");
});
