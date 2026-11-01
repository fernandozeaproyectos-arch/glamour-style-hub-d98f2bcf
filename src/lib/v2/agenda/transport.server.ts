const UA = "GlamourEstiloAgenda/2.0 (+https://glamouryestilo.com/agenda)";
export function publicUrl(raw: string, base?: string): URL {
  let u: URL;
  try {
    u = new URL(raw, base);
  } catch {
    throw new Error("invalid-public-url");
  }
  if (
    u.href.length > 8192 ||
    u.protocol !== "https:" ||
    u.username ||
    u.password ||
    (u.port && u.port !== "443") ||
    !u.hostname.includes(".") ||
    /^[\d.]+$/.test(u.hostname) ||
    u.hostname.includes(":") ||
    /(?:^|\.)(localhost|local|internal|test|invalid)$/.test(u.hostname)
  )
    throw new Error("unsafe-url");
  u.hash = "";
  return u;
}
export function sameOrigin(a: string, b: string): boolean {
  try {
    return (
      publicUrl(a).hostname.replace(/^www\./, "") === publicUrl(b).hostname.replace(/^www\./, "")
    );
  } catch {
    return false;
  }
}
export async function boundedText(response: Response, limit = 2000000): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) throw new Error("source-too-large");
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let p = 0;
  for (const c of chunks) {
    bytes.set(c, p);
    p += c.length;
  }
  let text = new TextDecoder().decode(bytes);
  if (
    /(?:charset|encoding)\s*=\s*["']?(?:iso-8859-1|windows-1252|latin)/i.test(
      (response.headers.get("content-type") || "") + " " + text.slice(0, 2000),
    )
  ) {
    try {
      text = new TextDecoder("windows-1252").decode(bytes);
    } catch {
      /* retain UTF-8 on runtimes without this codec */
    }
  }
  return text;
}
export async function fetchPublic(
  raw: string,
  origin?: string,
  timeoutMs = 10000,
): Promise<Response> {
  let url = publicUrl(raw);
  for (let hop = 0; hop < 4; hop++) {
    if (origin && !sameOrigin(url.href, origin))
      throw new Error(`cross-origin-redirect: ${url.origin}`);
    const response = await fetch(url, {
      headers: {
        "user-agent": UA,
        accept:
          "text/html,application/rss+xml,application/atom+xml,application/xml,text/calendar;q=0.9,*/*;q=0.5",
      },
      redirect: "manual",
      signal: AbortSignal.timeout(Math.max(1, timeoutMs)),
    });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const loc = response.headers.get("location");
      await response.body?.cancel();
      if (!loc) throw new Error("redirect-without-location");
      try {
        url = publicUrl(loc, url.href);
      } catch (e) {
        if (e instanceof Error && e.message === "invalid-public-url")
          throw new Error(`redirect-invalid-location: ${url.origin}`);
        throw e;
      }
      continue;
    }
    return response;
  }
  throw new Error("redirect-limit");
}
/** Respect the longest matching rule for our bot, with wildcard fallback. */
export function robotsAllows(text: string, path: string): boolean {
  const groups: Array<{ agents: string[]; rules: Array<{ path: string; allow: boolean }> }> = [];
  let current = { agents: [] as string[], rules: [] as Array<{ path: string; allow: boolean }> };
  let hadRules = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.split("#")[0].trim();
    const m = line.match(/^([^:]+):\s*(.*)$/);
    if (!m) continue;
    const k = m[1].toLowerCase(),
      v = m[2].trim();
    if (k === "user-agent") {
      if (hadRules) {
        groups.push(current);
        current = { agents: [], rules: [] };
        hadRules = false;
      }
      current.agents.push(v.toLowerCase());
    } else if ((k === "allow" || k === "disallow") && current.agents.length) {
      hadRules = true;
      if (v) current.rules.push({ path: v, allow: k === "allow" });
    }
  }
  groups.push(current);
  const specific = groups.filter((g) =>
    g.agents.some((a) => a !== "*" && "glamourestiloagenda".includes(a)),
  );
  const rules = (specific.length ? specific : groups.filter((g) => g.agents.includes("*"))).flatMap(
    (g) => g.rules,
  );
  let result = true,
    score = -1;
  for (const r of rules) {
    const anchored = r.path.endsWith("$");
    const pattern = anchored ? r.path.slice(0, -1) : r.path;
    const parts = pattern.split("*");
    if (!path.startsWith(parts[0])) continue;
    let position = parts[0].length,
      matched = true;
    for (let n = 1; n < parts.length; n++) {
      const part = parts[n];
      if (n === parts.length - 1 && anchored) {
        if (!path.endsWith(part) || path.length - part.length < position) matched = false;
        position = path.length;
        break;
      }
      const found = path.indexOf(part, position);
      if (found < 0) {
        matched = false;
        break;
      }
      position = found + part.length;
    }
    if (!matched || (anchored && position !== path.length)) continue;
    const length = r.path.replace(/[*$]/g, "").length;
    if (length > score || (length === score && r.allow)) {
      score = length;
      result = r.allow;
    }
  }
  return result;
}
export async function sourceRobots(url: string): Promise<string> {
  const u = publicUrl(url);
  u.pathname = "/robots.txt";
  u.search = "";
  const response = await fetchPublic(u.href, url);
  if ([404, 410].includes(response.status)) return "";
  if (!response.ok) throw new Error(`robots-http-${response.status}`);
  const text = await boundedText(response, 128000);
  if (/<html|<!doctype/i.test(text)) throw new Error("robots-not-text");
  return text;
}
export async function verifyImage(url: string, sourceRoot?: string): Promise<boolean> {
  try {
    const u = publicUrl(url);
    const cdn =
      /^(?:upload\.wikimedia\.org|dynamicmedia\.livenationinternational\.com|images\.squarespace-cdn\.com|images\.axs\.com|axsshowpicstorage\.blob\.core\.windows\.net|(?:[a-z0-9-]+\.)?cloudfront\.net|s1\.ticketm\.net|media\.ticketmaster\.com)$/i;
    if (sourceRoot && !sameOrigin(u.href, sourceRoot) && !cdn.test(u.hostname)) return false;
    const r = await fetchPublic(u.href, u.href);
    const ok = r.ok && (r.headers.get("content-type") || "").toLowerCase().startsWith("image/");
    await r.body?.cancel();
    return ok;
  } catch {
    return false;
  }
}
