/**
 * Helpers RSS puros. Sin lógica de negocio, sin scraping de páginas.
 */
import { XMLParser, XMLValidator } from "fast-xml-parser";
import { fixSpelling } from "../spelling";
import { fetchSource, sourceFailure } from "./transport.server";

export interface RssItem {
  title: string;
  link: string;
  description: string;
  pubDate?: string;
  image?: string | null;
  hasFullContent: boolean;
}

function xmlText(value: unknown): string {
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (value && typeof value === "object" && "#text" in value) return String(value["#text"] ?? "");
  return "";
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<\/(?:p|div|li)>|<br\s*\/?\s*>/gi, "\n\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[^\S\n]+/g, " ")
    .replace(/\n\s*\n/g, "\n\n")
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

export async function fetchRss(
  url: string,
  report: (issue: string) => void = () => {},
): Promise<RssItem[]> {
  try {
    const res = await fetchSource(url, {
      headers: { "User-Agent": "GlamourEstiloBot/2.0 (+https://glamouryestilo.com)" },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) {
      report(`RSS HTTP ${res.status}: ${new URL(url).hostname}`);
      return [];
    }
    const body = await res.text();
    if (body.length > 2_000_000) throw new Error("rss-too-large");
    if (XMLValidator.validate(body) !== true) throw new Error("invalid-xml");
    if (!/<(?:rss|feed)(?:\s|>)/i.test(body)) throw new Error("not-rss-or-atom");
    const items = parseRss(body);
    if (!items.length) report(`RSS empty: ${new URL(url).hostname}`);
    return items;
  } catch (error) {
    report(`RSS failure ${sourceFailure(error)}: ${new URL(url).hostname}`);
    return [];
  }
}

export function parseRss(body: string): RssItem[] {
  const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_" });
  const data = parser.parse(body);
  const channel = data?.rss?.channel ?? data?.feed;
  if (!channel) return [];
  const raw = (channel.item ?? channel.entry ?? []) as Record<string, unknown>[];
  const arr = Array.isArray(raw) ? raw : [raw];
  return arr
    .slice(0, 8)
    .map((it) => {
      const links = Array.isArray(it.link) ? it.link : [it.link];
      const link =
        typeof it.link === "string"
          ? it.link
          : (links.find(
              (entry) =>
                entry &&
                typeof entry === "object" &&
                (!entry["@_rel"] || entry["@_rel"] === "alternate"),
            )?.["@_href"] ?? "");
      const content = it["content:encoded"] ?? it.content;
      const fullContent =
        typeof content === "string" ? content : (content as { "#text"?: string })?.["#text"];
      const full = fullContent || xmlText(it.description) || xmlText(it.summary);
      return {
        title: fixSpelling(stripHtml(xmlText(it.title))),
        link: String(link),
        description: fixSpelling(stripHtml(String(full))),
        hasFullContent: !!fullContent,
        pubDate: String(it.pubDate ?? it.published ?? ""),
        image: pickImage(it),
      };
    })
    .filter((i) => i.title && i.link);
}

export function descriptionToParagraphs(text: string): string[] {
  const blocks = text
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  if (blocks.length > 1) return blocks;
  const sentences = text.split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÑ¿¡])/);
  const out: string[] = [];
  for (let i = 0; i < sentences.length; i += 3) {
    const p = sentences
      .slice(i, i + 3)
      .join(" ")
      .trim();
    if (p) out.push(p);
  }
  return out;
}
