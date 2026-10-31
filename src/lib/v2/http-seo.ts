/** Canonical host and crawl headers; no authentication or routing bypasses. */
export function canonicalRedirect(request: Request): Response | null {
  const url = new URL(request.url);
  if (url.hostname !== "glamouryestilo.com" && url.hostname !== "www.glamouryestilo.com")
    return null;
  if (url.hostname === "glamouryestilo.com" && url.protocol === "https:") return null;
  url.hostname = "glamouryestilo.com";
  url.protocol = "https:";
  return Response.redirect(url.toString(), 308);
}
export function applySeoHeaders(request: Request, response: Response): Response {
  const path = new URL(request.url).pathname;
  const privatePage = /^\/admin(?:\/|$)|^\/api(?:\/|$)/.test(path);
  if ((path === "/" || /^\/agenda\/?$/.test(path)) && response.status < 400) {
    const headers = new Headers(response.headers);
    headers.set("Cache-Control", "private, no-store");
    headers.set("CDN-Cache-Control", "no-store");
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  }
  if (!privatePage && path !== "/revista/imprimir" && response.status < 400) return response;
  const headers = new Headers(response.headers);
  headers.set("X-Robots-Tag", "noindex, follow");
  if (privatePage || response.status >= 400) headers.set("Cache-Control", "no-store");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
