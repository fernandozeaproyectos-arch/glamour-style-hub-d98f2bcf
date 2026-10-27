import type { supabaseAdmin } from "@/integrations/supabase/client.server";
import { adaptItem, isSpanish, similarity, toHtml } from "./adapt";

const CATEGORY: Record<string, string> = { glamour: "celebridades" };

async function sha1(input: string) {
  const buf = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Pure-scraping RSS engine: adapts recent Spanish items and publishes them with the source's photo. */
export async function runRssEngine(db: typeof supabaseAdmin, maxPublish = 3) {
  const { fetchRss } = await import("@/lib/editorial/sources/rss.server");
  const { scrapeOgImage } = await import("@/lib/editorial/sources/og-image.server");
  const { prepareCover } = await import("@/lib/covers/prepare.server");
  const { quotaLeft } = await import("@/lib/news-autopublish");
  const { bogotaDayRange } = await import("@/lib/mcp/editorial-policy");
  const deadline = Date.now() + 45_000;
  const count = async (since: string) =>
    (await db.from("articles").select("id", { count: "exact", head: true })
      .eq("is_published", true).gte("published_at", since)).count ?? 99;
  let quota = Math.min(maxPublish, quotaLeft(
    await count(new Date(Date.now() - 3_600_000).toISOString()), await count(bogotaDayRange().start)));
  const report = { quota, published: [] as { id: string; slug: string; title: string }[], skipped: [] as string[] };
  if (quota <= 0) return report;

  const { data: sources } = await db.from("sources").select("name, rss_url, category_slug")
    .eq("is_active", true).not("rss_url", "ilike", "%news.google.%");
  const { data: recent } = await db.from("articles").select("title")
    .gte("created_at", new Date(Date.now() - 10 * 86_400_000).toISOString()).limit(1000);
  const titles = (recent ?? []).map((r) => r.title);
  const feeds = await Promise.all((sources ?? []).map(async (s) => ({ s, items: await fetchRss(s.rss_url) })));
  const maxAge = Date.now() - 2 * 86_400_000;
  // Round-robin across sources so one outlet never dominates a run.
  const queue: { s: (typeof feeds)[number]["s"]; it: Awaited<ReturnType<typeof fetchRss>>[number] }[] = [];
  for (let i = 0; i < 8; i++) for (const f of feeds) if (f.items[i]) queue.push({ s: f.s, it: f.items[i] });

  for (const { s, it } of queue) {
    if (quota <= 0 || Date.now() > deadline) break;
    const when = Date.parse(it.pubDate ?? "");
    if (!when || when < maxAge || !isSpanish(it.title + " " + it.description)) continue;
    const adapted = adaptItem(it);
    if (!adapted) { report.skipped.push(`pocos datos: ${it.title.slice(0, 60)}`); continue; }
    if (titles.some((t) => similarity(t, adapted.title) >= 0.6)) continue;
    const fingerprint = await sha1(`rss:${it.link}`);
    const { data: dup } = await db.from("articles").select("id").eq("fingerprint", fingerprint).maybeSingle();
    if (dup) continue;
    const candidates = [it.image, await scrapeOgImage(it.link).catch(() => null)].filter(
      (u, i, a): u is string => !!u && /^https:\/\//.test(u) && a.indexOf(u) === i);
    let cover: string | null = null;
    for (const url of candidates) {
      try {
        const res = await prepareCover(db as never, url, {
          alt: adapted.title.slice(0, 190), sourceUrl: it.link, credit: `Foto: ${s.name}`,
          license: "Imagen del medio de origen",
          permission: "Fotografía del medio citado, publicada con crédito y enlace a la nota original (autorización del propietario del sitio).",
          pressHost: new URL(url).hostname,
        });
        const { data: used } = await db.from("articles").select("id").eq("cover_image_url", res.url).maybeSingle();
        if (!used) { cover = res.url; break; }
      } catch { /* try next candidate */ }
    }
    if (!cover) { report.skipped.push(`sin foto válida: ${adapted.title.slice(0, 60)}`); continue; }
    const content = toHtml(adapted.paragraphs, s.name, it.link);
    const words = adapted.paragraphs.join(" ").split(/\s+/).length;
    const slug = `${adapted.title.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9\s-]/g, "").trim().replace(/\s+/g, "-").slice(0, 90)}-${fingerprint.slice(0, 6)}`;
    const { data: row, error } = await db.from("articles").insert({
      slug, title: adapted.title.slice(0, 200), excerpt: adapted.excerpt, content,
      cover_image_url: cover, cover_image_alt: adapted.title.slice(0, 190),
      category_slug: CATEGORY[s.category_slug] ?? s.category_slug,
      source_name: s.name, source_url: it.link, tags: [], reading_minutes: Math.max(2, Math.round(words / 220)),
      is_published: true, published_at: new Date().toISOString(), fingerprint,
      article_type: "external", source_type: "external", publication_mode: "original",
      review_status: "published", author: "Redacción Glamour & Estilo",
    } as never).select("id, slug").single();
    if (error) { report.skipped.push(`insert: ${error.message}`); continue; }
    titles.push(adapted.title);
    quota--;
    report.published.push({ ...(row as { id: string; slug: string }), title: adapted.title });
  }
  return report;
}
