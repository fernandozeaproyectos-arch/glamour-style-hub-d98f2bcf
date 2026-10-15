/** Exact event associations only: never use a listing's generic sharing image. */
const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0*39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
const fold = (s: string) => decode(s).replace(/<[^>]*>/g, " ").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
function attribute(tag: string, name: string) {
  return decode(new RegExp(`\\b${name}\\s*=\\s*(["'])([\\s\\S]*?)\\1`, "i").exec(tag)?.[2] ?? "");
}
export function officialImageCandidates(html: string, pageUrl: string, eventName: string): string[] {
  const expected = fold(eventName);
  if (!expected) return [];
  const urls: string[] = [];
  // Honor <base href> (e.g. auditorio.com.mx serves "assets/..." relative to the site root).
  let base = pageUrl;
  try {
    const href = /<base\b[^>]*>/i.exec(html)?.[0];
    if (href && attribute(href, "href")) base = new URL(attribute(href, "href"), pageUrl).href;
  } catch { /* Keep page URL. */ }
  const add = (raw: string) => {
    try {
      if (!raw || raw === "#") return;
      const url = new URL(decode(raw), base);
      if (url.protocol === "https:" && !url.username && !url.password && !url.port && !/logo|favicon|placeholder|(?:^|\/)default(?:[._-]|$)|mapa|\/icons\//i.test(url.pathname)) urls.push(url.href);
    } catch { /* Not an image URL. */ }
  };
  for (const match of html.matchAll(/<img\b[^>]*>/gi)) {
    const tag = match[0];
    if (fold(attribute(tag, "alt")) === expected) {
      const src = attribute(tag, "data-src") || attribute(tag, "src");
      if (new URL(pageUrl).hostname === "granteatronacional.pe" && /\/styles\/[^/]+\/public\//.test(src)) {
        add(src.replace(/\/styles\/[^/]+\/public\//, "/").split("?")[0]);
      }
      add(src);
    }
  }
  if (new URL(pageUrl).hostname === "teatrometropolitano.com") {
    for (const block of html.split(/<div\b[^>]*class=["']slide["'][^>]*>/i).slice(1)) {
      const title = /<h2\b[^>]*class=["']slide__title["'][^>]*>([\s\S]*?)<\/h2>/i.exec(block)?.[1];
      if (fold(title ?? "") !== expected) continue;
      const image = /<img\b[^>]*>/i.exec(block)?.[0];
      if (image) add(attribute(image, "src"));
    }
  }
  const heading = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html)?.[1];
  const meta = [...html.matchAll(/<meta\b[^>]*>/gi)].map(m => m[0]);
  const title = meta.find(tag => attribute(tag, "property") === "og:title");
  const pageTitle = title ? fold(attribute(title, "content")).split(" ") : [];
  const exactDetail = fold(heading ?? "") === expected || pageTitle.join(" ") === expected;
  if (exactDetail) {
    for (const tag of meta) {
      if (/^(og:image(?::secure_url)?|twitter:image)$/.test(attribute(tag, "property") || attribute(tag, "name"))) add(attribute(tag, "content"));
    }
    // Santander stores the event's image as the background of its title section.
    for (const match of html.matchAll(/<section\b[^>]*(?:evento-titulo|titulo-pagina)[^>]*>/gi)) {
      const image = /background-image\s*:\s*url\(\s*['"]?([^'"\)]+)/i.exec(match[0])?.[1];
      if (image) add(image);
    }
  }
  return [...new Set(urls)];
}