/**
 * TIPO A: contenido externo verificado.
 *
 * Whitelist estricta de medios oficiales, reconocidos y especializados.
 * Cero Google News, cero agregadores. Si una fuente falla → se ignora,
 * sin cascadas de recuperación.
 */
import type { DraftArticle, SourceType } from "../types";
import { fetchRss, descriptionToParagraphs } from "./rss.server";
import { REGISTERED_SOURCES } from "./official-sources";

interface SourceDef {
  name: string;
  rss: string;
  category: string;
   /** Clasificación editorial de la fuente. Por defecto: fuente en revisión. */
  type?: SourceType;
}

/**
 * Fuentes whitelisted. Editar aquí para añadir/quitar medios.
 * Todas son en español o feeds especializados en certámenes.
 */
const SOURCES: SourceDef[] = [
  // Certámenes — medios especializados
  { name: "Missosology",      rss: "https://missosology.org/feed/",   category: "certamenes", type: "recognized" },
  { name: "Sash Factor",      rss: "https://sashfactor.com/feed/",    category: "certamenes", type: "recognized" },
  { name: "Global Beauties",  rss: "https://globalbeauties.com/feed/", category: "certamenes", type: "recognized" },
  // Belleza
  { name: "Vanidades",        rss: "https://www.vanidades.com/feed/", category: "belleza", type: "recognized" },
  // Celebridades
  // Quién solo detecta temas: su texto nunca se convierte en contenido público.
  { name: "Quién",            rss: "https://www.quien.com/rss",       category: "celebridades", type: "external" },
];

export function configuredSourceType(name: string): SourceType | undefined {
  return SOURCES.find((source) => source.name.toLocaleLowerCase("es-MX") === name.toLocaleLowerCase("es-MX"))?.type;
}

const STOCK_RE = /(unsplash|pexels|pixabay|istockphoto|gettyimages|shutterstock|stock\.adobe|placehold)/i;
const LOGO_RE  = /(logo|sprite|icon|avatar|placeholder|default[-_]?(image|cover|thumb))/i;

function buildHtml(paragraphs: string[]): string {
  return paragraphs.filter(Boolean).map((p) => `<p>${p}</p>`).join("\n");
}

function buildExcerpt(text: string, max = 220): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const dot = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "), cut.lastIndexOf("! "));
  return (dot > 80 ? cut.slice(0, dot + 1) : cut).trim() + "…";
}

const GENERIC_PRESS_TITLE_RE = /^public\s+st[ae]tement(?:\s*[-–—:]?\s*\d+)?$/i;

/** Evita publicar como titular el rótulo genérico de un comunicado. */
export function resolveOfficialTitle(feedTitle: string, paragraphs: string[]): string {
  if (!GENERIC_PRESS_TITLE_RE.test(feedTitle.trim())) return feedTitle;
  const first = (paragraphs[0] ?? "").replace(/\s+/g, " ").trim();
  if (!first) return "Comunicado oficial";
  const sentence = first.split(/(?<=[.!?])\s+/)[0] ?? first;
  const compact = sentence.replace(/[.!?]+$/, "").trim();
  if (compact.length <= 180) return compact;
  const cut = compact.slice(0, 177);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), 120)).trim()}…`;
}

function isGenericPressTitle(title: string): boolean {
  return GENERIC_PRESS_TITLE_RE.test(title.trim()) || /^comunicado oficial$/i.test(title.trim());
}

function decodePageText(value: string): string {
  return value
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;|&#34;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_match, code) => String.fromCodePoint(Number(code)))
    .replace(/\s+/g, " ")
    .trim();
}

interface OfficialPost {
  title?: string;
  paragraphs: string[];
}

async function fetchOfficialPost(url: string): Promise<OfficialPost> {
  try {
    const parsed = new URL(url);
    const slug = parsed.pathname.split("/").filter(Boolean).at(-1);
    if (!slug) return { paragraphs: [] };
    const endpoint = `${parsed.origin}/wp-json/wp/v2/posts?slug=${encodeURIComponent(slug)}`;
    const response = await fetch(endpoint, {
      headers: { "User-Agent": "GlamourEstiloBot/2.0 (+https://glamouryestilo.com)" },
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) return { paragraphs: [] };
    const posts = await response.json() as Array<{
      title?: { rendered?: string };
      content?: { rendered?: string };
    }>;
    const rendered = posts[0]?.content?.rendered ?? "";
    const paragraphs = [...rendered.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)]
      .map((match) => decodePageText(match[1]))
      .filter((paragraph) => paragraph.length >= 20);
    const postTitle = decodePageText(posts[0]?.title?.rendered ?? "");
    return { title: postTitle || undefined, paragraphs };
  } catch {
    return { paragraphs: [] };
  }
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
  const all: SourceDef[] = [
    ...SOURCES,
    ...REGISTERED_SOURCES.filter((r) => r.type === "official" || r.type === "recognized" || (r.type === "authorized" && !!r.agreement)),
  ];
  for (const source of all) {
    const items = await fetchRss(source.rss);
    for (const item of items.slice(0, 4)) {
      // imagen: solo la que venga del RSS, sin scraping adicional
      const img = item.image ?? "";
      let paragraphs = descriptionToParagraphs(item.description);
      let officialPostTitle: string | undefined;
      if (source.type === "official") {
        const officialPost = await fetchOfficialPost(item.link);
        officialPostTitle = officialPost.title;
        if (officialPost.paragraphs.length > paragraphs.length) paragraphs = officialPost.paragraphs;
      }
      const text = paragraphs.join(" ");
      const resolvedTitle = source.type === "official"
        ? resolveOfficialTitle(
            officialPostTitle && !isGenericPressTitle(officialPostTitle) ? officialPostTitle : item.title,
            paragraphs,
          )
        : item.title;
      const built = buildByMode(source, resolvedTitle, item.link, paragraphs, text);
      drafts.push({
        type: "external",
        title: resolvedTitle,
        excerpt: built.excerpt,
        contentHtml: built.html,
        sourceType: source.type ?? "external",
        publicationMode: built.mode,
        reviewReason: built.reviewReason,
        categorySlug: source.category,
        tags: deriveTags(resolvedTitle, source.category),
        coverImageUrl: img,
        coverImageAlt: resolvedTitle,
        fingerprintInput: item.link,
        sourceName: source.name,
        sourceUrl: item.link,
        publishedAt: item.pubDate ? safeDate(item.pubDate) : undefined,
      });
    }
  }
  return drafts;
}

const RUMOR_RE = /\b(rumor|rumores|se rumora|supuestamente|presuntamente|al parecer|filtraci[oó]n|sin confirmar|habr[ií]a|estar[ií]a|ser[ií]a la nueva)\b/i;

function esc(t: string): string {
  return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function cut250(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= 250) return clean;
  const c = clean.slice(0, 249);
  const sp = c.lastIndexOf(" ");
  return (sp > 150 ? c.slice(0, sp) : c).trim() + "…";
}

const LEAD_PREFIXES = [
  "Entre los datos publicados por",
  "La cobertura de",
  "De acuerdo con la información disponible en",
  "Según lo documentado por",
] as const;

/**
 * Cobertura factual sin IA para medios reconocidos. Conserva únicamente
 * hechos breves del RSS y los reorganiza con aperturas editoriales propias.
 */
function buildRecognizedCoverage(name: string, title: string, link: string, paragraphs: string[], text: string) {
  const sentences = (paragraphs.length ? paragraphs : [text])
    .flatMap((paragraph) => paragraph.split(/(?<=[.!?])\s+/))
    .map((sentence) => sentence.replace(/\s+/g, " ").trim())
    .filter((sentence) => sentence.length > 30);
  const facts = [...new Set(sentences)].slice(0, 9);
  if (facts.length < 5 || facts.join(" ").length < 400) return null;
  const seed = Array.from(title).reduce((sum, char) => sum + char.charCodeAt(0), 0);
  const prefix = LEAD_PREFIXES[seed % LEAD_PREFIXES.length];
  const grouped: string[] = [];
  for (let index = 0; index < facts.length; index += 2) {
    grouped.push(facts.slice(index, index + 2).join(" "));
  }
  return [
    `<p>${prefix} ${name}, ${esc(grouped[0].replace(/^./, (character) => character.toLowerCase()))}</p>`,
    ...grouped.slice(1).map((paragraph) => `<p>${esc(paragraph)}</p>`),
    `<p><strong>Fuente: ${name}.</strong> <a href="${link}" target="_blank" rel="noopener">Consultar la publicación original</a></p>`,
  ].join("\n");
}

/** Reglas deterministas por tipo de fuente (sin IA). */
export function buildByMode(
  source: { name: string; type?: SourceType },
  title: string,
  link: string,
  paragraphs: string[],
  text: string,
): { mode: DraftArticle["publicationMode"]; excerpt: string; html: string; reviewReason?: string } {
  const type = source.type ?? "external";
  const name = esc(source.name);
  const url = esc(link);
  const short = cut250(text || title);
  const excerptHtml = `<p>${esc(short)}</p>\n<p><em>Información publicada originalmente por ${name}.</em> <a href="${url}" target="_blank" rel="noopener nofollow">Leer la nota completa en ${name}</a></p>`;

  // Medio externo sin convenio: solo detector de temas. Nunca se publica ni
  // se guarda su texto; queda en revisión con título, medio y URL original.
  if (type === "external") {
    const topicHtml = `<p>Tema detectado en ${name}: ${esc(title)}</p>\n<p><a href="${url}" target="_blank" rel="noopener nofollow">${url}</a></p>`;
    return { mode: "review", excerpt: title.slice(0, 250), html: topicHtml, reviewReason: "Pendiente de fuente oficial o autorización" };
  }

  let reviewReason: string | undefined;
  if (type === "doubtful") reviewReason = "fuente-dudosa";
  else if (RUMOR_RE.test(`${title} ${text.slice(0, 600)}`)) reviewReason = "rumor-no-confirmado";
  else if (!text || text.length < 120) reviewReason = "texto-insuficiente";
  else if ((type === "official" || type === "authorized") && paragraphs.length < 2) reviewReason = "texto-incompleto";
  if (reviewReason) {
    // En revisión nunca se guarda el cuerpo completo de terceros.
    return { mode: "review", excerpt: short, html: excerptHtml, reviewReason };
  }

  if (type === "official") {
    // Una fuente oficial puede publicar el comunicado completo: no se resume
    // ni se aplica el límite de 250 caracteres al cuerpo.
    const completeParagraphs = paragraphs.filter((p) => p.trim().length > 0);
    const html = [
      ...completeParagraphs.map((p) => `<p>${esc(p)}</p>`),
      `<p><strong>Fuente oficial: ${name}.</strong> <a href="${url}" target="_blank" rel="noopener">Consultar el comunicado original</a></p>`,
    ].join("\n");
    return { mode: "official_brief", excerpt: buildExcerpt(completeParagraphs[0] ?? title), html };
  }
  if (type === "recognized") {
    const html = buildRecognizedCoverage(name, title, url, paragraphs, text);
    if (!html) {
      return { mode: "review", excerpt: short, html: excerptHtml, reviewReason: "información-insuficiente" };
    }
    return { mode: "official_brief", excerpt: buildExcerpt(text), html };
  }
  if (type === "authorized") {
    const html = `${buildHtml(paragraphs)}\n<p><em>Publicado originalmente por ${name}. Contenido distribuido con autorización; Glamour & Estilo no reclama su autoría.</em> <a href="${url}" target="_blank" rel="noopener">Leer en ${name}</a></p>`;
    return { mode: "distributed", excerpt: buildExcerpt(paragraphs[0] ?? title), html };
  }
  return { mode: "excerpt", excerpt: short, html: excerptHtml };
}

function safeDate(s: string): string | undefined {
  const d = new Date(s);
  return Number.isFinite(d.getTime()) ? d.toISOString() : undefined;
}
