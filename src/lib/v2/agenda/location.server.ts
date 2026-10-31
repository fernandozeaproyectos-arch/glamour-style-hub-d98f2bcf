import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { visitorArea, type VisitorArea } from "./location";

export function areaFromRequest(
  request: Pick<Request, "headers"> & { cf?: Record<string, unknown> },
): VisitorArea | null {
  const cf = request.cf;
  if (cf) {
    const area = visitorArea(cf);
    if (area) return area;
  }
  const h = request.headers;
  const internal = h.get("x-ge-visitor-area");
  if (internal) {
    try {
      return visitorArea(JSON.parse(internal));
    } catch {
      /* ignore malformed metadata */
    }
  }
  return visitorArea({
    country:
      h.get("cf-ipcountry") || h.get("x-vercel-ip-country") || h.get("cloudfront-viewer-country"),
    city: h.get("cf-ipcity") || h.get("x-vercel-ip-city") || h.get("cloudfront-viewer-city"),
    latitude: h.get("cf-iplatitude") || h.get("x-vercel-ip-latitude"),
    longitude: h.get("cf-iplongitude") || h.get("x-vercel-ip-longitude"),
  });
}

export function prepareVisitorRequest(request: Request): Request {
  const headers = new Headers(request.headers);
  headers.delete("x-ge-visitor-area");
  const cf = (request as Request & { cf?: Record<string, unknown> }).cf;
  const area = areaFromRequest({ headers, cf });
  if (area) headers.set("x-ge-visitor-area", JSON.stringify(area));
  // Vite/h3 can provide a proxied Request, which undici cannot use as constructor input.
  // Copy its public URL/method/body instead; preserve streaming POST bodies.
  const init: RequestInit & { duplex?: "half" } = {
    method: request.method,
    headers,
    redirect: request.redirect,
  };
  if (request.method !== "GET" && request.method !== "HEAD") {
    init.body = request.body;
    init.duplex = "half";
  }
  return new Request(request.url, init);
}
export function currentVisitorArea(): VisitorArea | null {
  try {
    setResponseHeader("Cache-Control", "private, no-store");
    setResponseHeader("CDN-Cache-Control", "no-store");
    return areaFromRequest(getRequest());
  } catch {
    return null;
  }
}
