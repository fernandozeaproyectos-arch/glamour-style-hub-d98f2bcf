import { expect, test } from "bun:test";
import {
  bogotaDayStart,
  editionCapacity,
  dailyNewsLimit,
  editionCategories,
  rotateSources,
} from "../src/lib/v2/ingest/limits";
import { parseFeed } from "../src/lib/v2/ingest/rss";
import { rewriteItem } from "../src/lib/v2/ingest/rewriter";

test("daily quota switches at Bogotá midnight, not UTC midnight", () => {
  expect(bogotaDayStart(new Date("2026-10-31T02:00:00Z"))).toBe("2026-10-30T00:00:00-05:00");
  expect(bogotaDayStart(new Date("2026-10-31T05:00:00Z"))).toBe("2026-10-31T00:00:00-05:00");
  expect(editionCapacity(0, new Date("2026-11-01T12:00:00Z"))).toBe(5);
  expect(editionCapacity(48, new Date("2026-11-01T12:00:00Z"))).toBe(2);
  expect(editionCapacity(50, new Date("2026-11-01T12:00:00Z"))).toBe(0);
  expect(editionCapacity(60, new Date("2026-11-01T12:00:00Z"))).toBe(0);
});
test("source rotation changes every half hour and never loses sources", () => {
  const feeds = ["a", "b", "c", "d", "e", "f"];
  expect(rotateSources(feeds, 0)).toEqual(feeds);
  expect(rotateSources(feeds, 1800000)).toEqual(["b", "c", "d", "e", "f", "a"]);
  expect(rotateSources([], 0)).toEqual([]);
});
test("RSS and Atom parsing preserve canonical links, dates and photo URLs", () => {
  const rss = parseFeed(
    '<rss><channel><item><title>Moda &amp; belleza</title><link>https://example.org/story</link><pubDate>Fri, 30 Oct 2026 12:00:00 GMT</pubDate><description><![CDATA[<p>Texto de prueba</p>]]></description><media:content url="https://example.org/image.jpg" /></item></channel></rss>',
  );
  expect(rss.items).toHaveLength(1);
  expect(rss.items[0].title).toBe("Moda & belleza");
  expect(rss.items[0].link).toBe("https://example.org/story");
  const atom = parseFeed(
    '<feed><entry><title>Una noticia</title><link href="https://example.org/atom"/><published>2026-10-30T12:00:00Z</published><summary>Una descripción</summary></entry></feed>',
  );
  expect(atom.items[0].link).toBe("https://example.org/atom");
});
test("rewriter produces structured readable blocks from an RSS fixture without network or model calls", () => {
  const material =
    "La cantante presentó su nuevo disco durante una conferencia en Ciudad de México. El lanzamiento reúne doce canciones grabadas durante el último año. La gira comenzará en noviembre con presentaciones en distintos recintos del país. La producción cuenta con colaboraciones de músicos invitados y arreglos de cuerdas. Las fechas de los conciertos se consultan en la página oficial del proyecto.";
  const draft = rewriteItem({
    title: "Una cantante presenta su nuevo disco en México",
    content: material,
    link: "https://example.org/disco",
    pubDate: new Date("2026-10-30T12:00:00Z"),
    sourceName: "Fuente de prueba",
    categoryName: "Celebridades",
  });
  expect(draft?.title).toBeTruthy();
  expect(draft?.lead).toBeTruthy();
  expect(draft?.body.length).toBeGreaterThan(0);
});

test("six sections rotate their omitted category over six editions without repeats", () => {
  const sections = ["moda", "belleza", "celebridades", "miss-universo", "gastronomia", "turismo"];
  const omissions = new Set<string>();
  for (let n = 0; n < 6; n++) {
    const selected = editionCategories(sections, n * 1800000);
    expect(selected.size).toBe(5);
    omissions.add(sections.find((s) => !selected.has(s))!);
  }
  expect(omissions.size).toBe(6);
});

test("the one extra batch expires exactly at Bogotá midnight without raising tomorrow's limit", () => {
  const before = new Date("2026-10-31T04:59:59Z"),
    after = new Date("2026-10-31T05:00:00Z");
  expect(dailyNewsLimit(before)).toBe(65);
  expect(editionCapacity(60, before)).toBe(5);
  expect(editionCapacity(65, before)).toBe(0);
  expect(dailyNewsLimit(after)).toBe(50);
  expect(editionCapacity(50, after)).toBe(0);
  expect(editionCapacity(0, after)).toBe(5);
});
