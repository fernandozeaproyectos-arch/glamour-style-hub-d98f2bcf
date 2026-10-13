/**
 * TIPO A: contenido externo verificado.
 *
 * Whitelist estricta de medios oficiales, reconocidos y especializados.
 * Cero Google News, cero agregadores. Si una fuente falla → se ignora,
 * sin cascadas de recuperación.
 */
import type { DraftArticle, SourceType } from "../types";
import { fetchRss, descriptionToParagraphs } from "./rss.server";
import { registeredSources } from "./registry.server";
import { eventDraftsFromHtml } from "./events";
import { eventDetailLinks } from "./event-discovery";
import { officialPageDrafts } from "./official-page-adapters";
import { escapeHtml, sameSourceOrigin, sensitiveTopic } from "../policy";
import { fetchSource, sourceFailure } from "./transport.server";
import type { RegisteredSource } from "./official-sources";

interface SourceDef {
  name: string;
  rss: string;
  category: string;
  /** Clasificación editorial de la fuente. Por defecto: fuente en revisión. */
  type?: SourceType;
  fullTextPermission?: string;
  imagePermission?: string;
  fullContent?: boolean;
  agreement?: string;
  eventPages?: string[];
  eventOnly?: boolean;
  discoverEvents?: boolean;
}

/**
 * Fuentes whitelisted. Editar aquí para añadir/quitar medios.
 * Todas son en español o feeds especializados en certámenes.
 */
const SOURCES: SourceDef[] = [
  // Feeds con 404/526/530 o timeout retirados hasta validar una URL operativa.
  // Celebridades
  // Quién solo detecta temas: su texto nunca se convierte en contenido público.
  { name: "Quién", rss: "https://www.quien.com/rss", category: "celebridades", type: "external" },
];

export function configuredSourceType(name: string): SourceType | undefined {
  return SOURCES.find(
    (source) => source.name.toLocaleLowerCase("es-MX") === name.toLocaleLowerCase("es-MX"),
  )?.type;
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

function deriveTags(title: string, category: string): string[] {
  const out = [category];
  const lower = title.toLowerCase();
  const dict: Record<string, string> = {
    "miss universo": "Miss Universo",
    "mexicana universal": "Mexicana Universal",
    "miss méxico": "Miss México",
    reina: "Reinas",
    certamen: "Certámenes",
    belleza: "Belleza",
    moda: "Moda",
  };
  for (const [k, v] of Object.entries(dict)) {
    if (lower.includes(k) && !out.includes(v)) out.push(v);
  }
  return out.slice(0, 6);
}

export async function collectExternalDrafts(
  report: (issue: string) => void = console.warn,
): Promise<DraftArticle[]> {
  const all: SourceDef[] = [
    ...SOURCES,
    ...registeredSources().filter(
      (r) =>
        r.type === "official" ||
        r.type === "recognized" ||
        (r.type === "authorized" && !!r.agreement),
    ),
  ];
  const deadline = Date.now() + 60_000;
  const collectSource = async (source: SourceDef): Promise<DraftArticle[]> => {
    const drafts: DraftArticle[] = [];
    for (const page of source.eventPages ?? []) {
      if (Date.now() >= deadline) {
        report(`collection-budget: ${source.name}`);
        break;
      }
      drafts.push(
        ...(await collectEventsFromPage(page, source, report, deadline, !!source.discoverEvents)),
      );
    }
    if (Date.now() >= deadline) {
      report(`collection-budget: ${source.name}`);
      return drafts;
    }
    if (source.eventOnly) return drafts;
    const items = await fetchRss(source.rss, report);
    for (const item of items.slice(0, 4)) {
      // imagen: solo la que venga del RSS, sin scraping adicional
      const img = item.image ?? "";
      const paragraphs = descriptionToParagraphs(item.description);
      if (
        Date.now() < deadline &&
        source.type === "official" &&
        sameSourceOrigin(item.link, source.rss)
      ) {
        const events = await collectEventsFromPage(item.link, source, report);
        if (events.length) {
          drafts.push(...events);
          continue;
        }
      }
      const text = paragraphs.join(" ");
      const resolvedTitle =
        source.type === "official" ? resolveOfficialTitle(item.title, paragraphs) : item.title;
      const built = buildByMode(source, resolvedTitle, item.link, paragraphs, text, {
        complete:
          !!source.fullContent && item.hasFullContent && sameSourceOrigin(item.link, source.rss),
      });
      const sourceTime = Date.parse(item.pubDate ?? "");
      if (built.mode === "distributed") {
        if (
          !Number.isFinite(sourceTime) ||
          sourceTime > Date.now() + 300_000 ||
          sourceTime < Date.now() - 72 * 3_600_000
        ) {
          built.reviewReason = "fecha-de-fuente-pendiente-o-desactualizada";
        } else {
          built.html += `\n<p>Publicación de la fuente: ${new Date(sourceTime).toISOString()}.</p>`;
        }
      }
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
        // Publication date belongs to this edition, not to the original medium.
        evidence:
          built.mode === "distributed"
            ? {
                kind: "licensed_full_text",
                url: item.link,
                checkedAt: new Date().toISOString(),
                permission: source.fullTextPermission ?? source.agreement,
              }
            : undefined,
        imagePermission: source.imagePermission,
        author: built.mode === "distributed" ? source.name : undefined,
      });
    }
    return drafts;
  };
  // Official sources get the collection budget first. Four workers bound network load.
  all.sort((a, b) => Number(b.type === "official") - Number(a.type === "official"));
  const results: DraftArticle[][] = new Array(all.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(4, all.length) }, async () => {
      while (next < all.length) {
        const index = next++;
        if (Date.now() >= deadline) {
          report(`collection-budget: ${all[index].name}`);
          results[index] = [];
          continue;
        }
        results[index] = await collectSource(all[index]);
      }
    }),
  );
  return results.flat();
}

function esc(t: string): string {
  return t
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Reglas deterministas por tipo de fuente (sin IA). */
export function buildByMode(
  source: { name: string; type?: SourceType; fullTextPermission?: string; agreement?: string },
  title: string,
  link: string,
  paragraphs: string[],
  text: string,
  options: { complete?: boolean } = {},
): { mode: DraftArticle["publicationMode"]; excerpt: string; html: string; reviewReason?: string } {
  const type = source.type ?? "external";
  const name = esc(source.name);
  const url = esc(link);

  // Other media detect topics; no article text is retained or copied.
  const topicHtml = `<p>Tema detectado en ${name}: ${esc(title)}</p>\n<p><a href="${url}" target="_blank" rel="noopener nofollow">Consultar la fuente</a></p>`;
  const review = (reason: string) => ({
    mode: "review" as const,
    excerpt: title.slice(0, 250),
    html: topicHtml,
    reviewReason: reason,
  });
  if (type === "external" || type === "recognized")
    return review("Pendiente de fuente oficial o autorización");
  if (type === "doubtful") return review("fuente-dudosa");
  if (!sameSourceOrigin(link, link)) return review("url-no-admitida");
  if (sensitiveTopic(`${title} ${text}`)) return review("tema-sensible-requiere-revisión");
  const permission =
    source.fullTextPermission ?? (type === "authorized" ? source.agreement : undefined);
  if (!permission?.trim()) return review("permiso-de-texto-ausente");
  if (!options.complete) return review("rss-resumen-no-es-artículo-completo");
  if (text.length < 400 || paragraphs.length < 2 || /(?:…|\.\.\.)\s*$/.test(text))
    return review("contenido-incompleto");
  const html = [
    ...paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`),
    `<p>Contenido distribuido con permiso de ${name}. <a href="${url}" target="_blank" rel="noopener">Consultar la publicación original</a>. Glamour &amp; Estilo no reclama la autoría de este texto.</p>`,
  ].join("\n");
  return { mode: "distributed", excerpt: buildExcerpt(paragraphs[0] ?? title), html };
}

async function collectEventsFromPage(
  url: string,
  source: SourceDef,
  report: (issue: string) => void,
  deadline = Date.now() + 15_000,
  discover = false,
): Promise<DraftArticle[]> {
  if (source.type !== "official" || !sameSourceOrigin(url, source.rss)) return [];
  try {
    const response = await fetchSource(url, {
      signal: AbortSignal.timeout(Math.max(1, Math.min(15000, deadline - Date.now()))),
      headers: { "User-Agent": "GlamourEstiloBot/3.0 (+https://glamouryestilo.com)" },
    });
    if (!response.ok) {
      report(`official page HTTP ${response.status}: ${source.name}`);
      return [];
    }
    const html = await response.text();
    if (html.length > 2_000_000) return [];
    const adapted = officialPageDrafts(html, url, source as RegisteredSource);
    const pageIssues: string[] = [];
    const drafts = adapted.length
      ? adapted
      : eventDraftsFromHtml(html, url, source as RegisteredSource, new Date(), (issue) =>
          pageIssues.push(issue),
        );
    if (discover) {
      for (const detail of eventDetailLinks(html, url)) {
        if (Date.now() >= deadline) break;
        drafts.push(...(await collectEventsFromPage(detail, source, report, deadline, false)));
      }
    }
    if (!drafts.length) pageIssues.forEach(report);
    return drafts;
  } catch (error) {
    report(`official page failure ${sourceFailure(error)}: ${source.name}`);
    return [];
  }
}
