import { XMLParser } from "fast-xml-parser";
import { sameSourceOrigin } from "../editorial/policy";
type Node = Record<string, unknown>;
const obj = (v: unknown): Node =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Node) : {};
const list = (v: unknown) => (Array.isArray(v) ? v : v ? [v] : []);
export function agendaFeedLinks(xml: string, url: string) {
  if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error("unsafe-feed");
  const root = obj(
    new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: "@_",
      processEntities: false,
    }).parse(xml),
  );
  const channel = obj(obj(root.rss).channel);
  const entries = [...list(channel.item), ...list(obj(root.feed).entry)];
  const links = new Set<string>();
  for (const entry of entries) {
    const n = obj(entry);
    for (const link of list(n.link)) {
      const href = typeof link === "string" ? link : String(obj(link)["@_href"] ?? "");
      try {
        const target = new URL(href, url);
        if (sameSourceOrigin(target.href, url) && target.href !== url) links.add(target.href);
      } catch {
        /* Unverified feed destinations are ignored. */
      }
    }
    if (links.size >= 200) break;
  }
  return [...links];
}
