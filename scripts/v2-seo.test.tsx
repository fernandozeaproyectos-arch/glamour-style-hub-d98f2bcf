import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { XMLParser } from "fast-xml-parser";
import { pageSeo, eventLd, LdJson } from "../src/lib/v2/seo";
import { newsEntry, urlset, urlEntry, sitemapUnavailable } from "../src/lib/v2/sitemap";
import { canonicalRedirect, applySeoHeaders } from "../src/lib/v2/http-seo";
import type { EventRow } from "../src/lib/v2/types";

describe("SEO v2", () => {
  test("canonical and social tags use the same URL, keep titles intact and strip HTML summaries", () => {
    const seo = pageSeo({
      title: "Moda & estilo",
      path: "/categorias/moda?pagina=2",
      description: "<b>Moda</b>   hoy",
    });
    expect(seo.links[0].href).toBe("https://glamouryestilo.com/categorias/moda?pagina=2");
    expect(seo.meta.find((m) => m.name === "description")?.content).toBe("Moda hoy");
    expect(seo.meta.find((m) => m.name === "twitter:title")?.content).toBe("Moda & estilo");
    expect(seo.meta.find((m) => m.name === "robots")?.content).toContain("max-image-preview:large");
    expect(seo.meta.find((m) => m.property === "og:image")?.content).toEndWith("/og-glamour-estilo-20261104.jpg");
  });
  test("empty archives can opt out of indexing", () => {
    expect(
      pageSeo({ title: "Vacío", description: "", path: "/revista", noindex: true }).meta.find(
        (m) => m.name === "robots",
      )?.content,
    ).toBe("noindex, follow");
  });
  test("JSON-LD cannot terminate its script element", () => {
    const html = renderToStaticMarkup(
      <LdJson data={{ title: "</script><script>alert(1)</script>" }} />,
    );
    expect(html.match(/<script/g)?.length).toBe(1);
    const payload = html.replace(/^<script[^>]*>/, "").replace(/<\/script>$/, "");
    expect(JSON.parse(payload).title).toContain("</script>");
  });
  test("event schema never fabricates organizer or ticket stock", () => {
    const ev = {
      slug: "concierto",
      title: "Concierto",
      starts_at: "2026-11-02T01:00:00Z",
      ticket_url: "https://example.com/tickets",
      venue: "Teatro",
      city: "CDMX",
      country: "MX",
    } as EventRow;
    const ld = eventLd(ev) as Record<string, unknown>;
    expect(ld.organizer).toBeUndefined();
    expect(ld.offers).toBeUndefined();
    expect(ld.startDate).toBe("2026-11-02T01:00:00.000Z");
    expect(ld.url).toBe("https://glamouryestilo.com/agenda/concierto");
  });
  test("news sitemap only contains the last 48 hours and safely escapes XML", () => {
    const now = new Date("2026-10-30T20:00:00Z");
    const a = { slug: "noticia", title: "Moda & <Belleza>", published_at: "2026-10-30T19:00:00Z" };
    const entry = newsEntry(a, now)!;
    const xml = urlset([entry], true);
    const parsed = new XMLParser().parse(xml);
    expect(parsed.urlset.url["news:news"]["news:title"]).toBe(a.title);
    expect(newsEntry({ ...a, published_at: "2026-10-27T00:00:00Z" }, now)).toBeNull();
    expect(newsEntry({ ...a, published_at: "2026-10-31T00:00:00Z" }, now)).toBeNull();
    expect(newsEntry({ ...a, published_at: "invalid" }, now)).toBeNull();
    expect(urlEntry("/agenda?pais=MX&pagina=2", "invalid")).toContain("&amp;");
    expect(urlEntry("/agenda", "invalid")).not.toContain("lastmod");
  });
  test("database outages fail with retryable 503, never a successful empty sitemap", () => {
    expect(sitemapUnavailable().status).toBe(503);
    expect(sitemapUnavailable().headers.get("retry-after")).toBe("300");
  });
  test("canonical host redirect preserves paths and queries and leaves previews alone", () => {
    expect(
      canonicalRedirect(new Request("https://www.glamouryestilo.com/agenda?pais=MX"))?.headers.get(
        "location",
      ),
    ).toBe("https://glamouryestilo.com/agenda?pais=MX");
    expect(canonicalRedirect(new Request("http://glamouryestilo.com/"))?.status).toBe(308);
    expect(canonicalRedirect(new Request("http://localhost:5174/"))).toBeNull();
  });
  test("admin, API, print duplicates and errors cannot be indexed or cached as public pages", () => {
    for (const [path, status] of [
      ["/admin/login", 200],
      ["/api/public/hooks/ingest", 401],
      ["/_serverFn/check-admin-session", 200],
      ["/revista/imprimir", 200],
      ["/missing", 404],
    ] as const) {
      const response = applySeoHeaders(
        new Request(`https://glamouryestilo.com${path}`),
        new Response("body", { status }),
      );
      expect(response.headers.get("x-robots-tag")).toBe("noindex, follow");
      expect(response.status).toBe(status);
    }
    expect(
      applySeoHeaders(new Request("https://glamouryestilo.com/"), new Response("ok")).headers.has(
        "x-robots-tag",
      ),
    ).toBe(false);
  });
  test("session responses never reuse another cookie's cached result and preserve Set-Cookie headers", () => {
    const headers = new Headers({ Vary: "Accept" });
    headers.append("Set-Cookie", "ge_admin=fixture-signed-session; HttpOnly; Secure; Path=/");
    headers.append("Set-Cookie", "other=fixture; HttpOnly; Secure; Path=/");
    const response = applySeoHeaders(
      new Request("https://glamouryestilo.com/_serverFn/session"),
      new Response("private", { headers }),
    );
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(response.headers.get("CDN-Cache-Control")).toBe("no-store");
    expect(response.headers.get("Vary")).toBe("Accept, Cookie");
    expect(response.headers.getSetCookie()).toHaveLength(2);
  });
});
