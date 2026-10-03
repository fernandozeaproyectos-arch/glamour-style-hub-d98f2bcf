/**
 * Helpers RSS puros. Sin lógica de negocio, sin scraping de páginas.
 */
import { XMLParser } from "fast-xml-parser";
import { fixSpelling } from "../spelling";

export interface RssItem {
  title: string;
  link: string;
  description: string;
  pubDate?: string;
  image?: string | null;
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function pickImage(item: Record<string, unknown>): string | null {
  const enc = item["enclosure"] as { "@_url"?: string } | undefined;
  if (enc?.["@_url"]) return enc["@_url"];
  const mc = item["media:content"] as { "@_url"?: string } | { "@_url"?: string }[] | undefined;
  if (Array.isArray(mc) && mc[0]?.["@_url"]) return mc[0]["@_url"]!;
  if (mc && !Array.isArray(mc) && mc["@_url"]) return mc["@_url"]!;
  const mt = item["media:thumbnail"] as { "@_url"?: string } | undefined;
  if (mt?.["@_url"]) return mt["@_url"];
  const desc = (item.description as string) ?? "";
  const m = desc.match(/<img[^>]+src=["']([^"']+)["']/i);
  return m ? m[1] : null;
}

export async function fetchRss(url: string): Promise<RssItem[]> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "GlamourEstiloBot/2.0 (+https://glamouryestilo.com)" },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return [];
    const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_" });
    const data = parser.parse(await res.text());
    const channel = data?.rss?.channel ?? data?.feed;
    if (!channel) return [];
    const raw = (channel.item ?? channel.entry ?? []) as Record<string, unknown>[];
    const arr = Array.isArray(raw) ? raw : [raw];
    return arr.slice(0, 8).map((it) => {
      const link = typeof it.link === "string" ? it.link : (it.link as { "@_href"?: string })?.["@_href"] ?? "";
      const full = (it["content:encoded"] as string) ?? (it.description as string) ?? (it.summary as string) ?? "";
      return {
        title: fixSpelling(stripHtml(String(it.title ?? ""))),
        link: String(link),
        description: fixSpelling(stripHtml(String(full)).slice(0, 8000)),
        pubDate: String(it.pubDate ?? it.published ?? ""),
        image: pickImage(it),
      };
    }).filter((i) => i.title && i.link);
  } catch {
    return [];
  }
}

export function descriptionToParagraphs(text: string): string[] {
  const sentences = text.split(/(?<=[\.\!\?])\s+(?=[A-ZÁÉÍÓÚÑ¿¡])/);
  const out: string[] = [];
  for (let i = 0; i < sentences.length; i += 3) {
    const p = sentences.slice(i, i + 3).join(" ").trim();
    if (p.length > 40) out.push(p);
  }
  return out;
}
