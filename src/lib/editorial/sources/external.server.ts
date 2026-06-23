/**
 * TIPO A: contenido externo verificado.
 *
 * Whitelist estricta de medios oficiales y especializados.
 * Cero Google News, cero agregadores. Si una fuente falla → se ignora,
 * sin cascadas de recuperación.
 */
import type { DraftArticle } from "../types";
import { fetchRss, descriptionToParagraphs } from "./rss.server";

interface SourceDef {
  name: string;
  rss: string;
  category: string;
}

/**
 * Fuentes whitelisted. Editar aquí para añadir/quitar medios.
 * Todas son en español o feeds especializados en certámenes.
 */
const SOURCES: SourceDef[] = [
  // Certámenes — medios especializados
  { name: "Missosology",      rss: "https://missosology.org/feed/",   category: "certamenes" },
  { name: "Sash Factor",      rss: "https://sashfactor.com/feed/",    category: "certamenes" },
  { name: "Global Beauties",  rss: "https://globalbeauties.com/feed/", category: "certamenes" },
  // Belleza
  { name: "Vanidades",        rss: "https://www.vanidades.com/feed/", category: "belleza" },
  // Celebridades
  { name: "Quién",            rss: "https://www.quien.com/rss",       category: "celebridades" },
];

const STOCK_RE = /(unsplash|pexels|pixabay|istockphoto|gettyimages|shutterstock|stock\.adobe|placehold)/i;
const LOGO_RE  = /(logo|sprite|icon|avatar|placeholder|default[-_]?(image|cover|thumb))/i;

function buildHtml(paragraphs: string[], sourceName: string, link: string): string {
  const body = paragraphs.filter(Boolean).map((p) => `<p>${p}</p>`).join("\n");
  const footer = `<p><em>Información reportada originalmente por ${sourceName}. <a href="${link}" target="_blank" rel="noopener noreferrer">Leer la nota completa en la fuente original</a>.</em></p>`;
  return body + "\n" + footer;
}

function buildExcerpt(text: string, max = 220): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const dot = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "), cut.lastIndexOf("! "));
  return (dot > 80 ? cut.slice(0, dot + 1) : cut).trim() + "…";
}

function deriveTags(title: string, category: string): string[] {
  const out = [category];
  const lower = title.toLowerCase();
  const dict: Record<string, string> = {
    "miss universo": "Miss Universo",
    "mexicana universal": "Mexicana Universal",
    "miss méxico": "Miss México",
    "reina": "Reinas",
    "certamen": "Certámenes",
    "belleza": "Belleza",
    "moda": "Moda",
  };
  for (const [k, v] of Object.entries(dict)) {
    if (lower.includes(k) && !out.includes(v)) out.push(v);
  }
  return out.slice(0, 6);
}

export async function collectExternalDrafts(): Promise<DraftArticle[]> {
  const drafts: DraftArticle[] = [];
  for (const source of SOURCES) {
    const items = await fetchRss(source.rss);
    for (const item of items.slice(0, 4)) {
      // imagen: solo la que venga del RSS, sin scraping adicional
      const img = item.image ?? "";
      if (!img || STOCK_RE.test(img) || LOGO_RE.test(img)) continue;
      const paragraphs = descriptionToParagraphs(item.description);
      if (paragraphs.length < 2) continue;
      const text = paragraphs.join(" ");
      if (text.length < 400) continue;
      drafts.push({
        type: "external",
        title: item.title,
        excerpt: buildExcerpt(paragraphs[0]),
        contentHtml: buildHtml(paragraphs, source.name, item.link),
        categorySlug: source.category,
        tags: deriveTags(item.title, source.category),
        coverImageUrl: img,
        coverImageAlt: item.title,
        fingerprintInput: item.link,
        sourceName: source.name,
        sourceUrl: item.link,
        publishedAt: item.pubDate ? safeDate(item.pubDate) : undefined,
      });
    }
  }
  return drafts;
}

function safeDate(s: string): string | undefined {
  const d = new Date(s);
  return Number.isFinite(d.getTime()) ? d.toISOString() : undefined;
}
