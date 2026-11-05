import { editorialPriority, sourceGeography } from "./editorial-priority";
/* ============================================================
   MOTOR DE INGESTA RSS → REDACCIÓN → PUBLICACIÓN
   - Lee todos los feeds activos.
   - Descarta duplicados (por URL y por titular similar).
   - Descarta ítems viejos (>48 h) y titulares no pertinentes.
   - Redacta con plantillas (sin IA) y publica directo.
   - Registra la corrida en ingest_runs para auditoría.
   Hasta 5 noticias priorizadas por geografía y tema cada 30 minutos, máximo 50/día.
   ============================================================ */
import {
  MAX_NEWS_PER_RUN,
  dailyNewsLimit,
  bogotaDayStart,
  editionCapacity,
  rotateSources,
} from "./limits";
import { dbWrite } from "@/lib/v2/db.server";
import { fetchFeed, type RawFeedItem } from "@/lib/v2/ingest/rss";
import { stripHtml, slugify, hashSeed } from "@/lib/v2/ingest/text";
import {
  rewriteItem,
  finalizeSlug,
  type FeedItem,
  type DraftArticle,
} from "@/lib/v2/ingest/rewriter";
import type { Feed } from "@/lib/v2/types";

type Parsed = RawFeedItem;

const MAX_ITEM_AGE_H = 48;
const EDITION_BUDGET_MS = 150000;
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

/* Decodifica entidades HTML de atributos (og:image, textos, etc.). */
function decodeEntities(s: string): string {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_m, h: string) => String.fromCharCode(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_m, d: string) => String.fromCharCode(Number(d)))
    .replace(/&amp;/g, "&")
    .replace(/&#0?38;/g, "&")
    .replace(/&#x0?26;/gi, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&mdash;/g, "—")
    .replace(/&ndash;/g, "–")
    .replace(/&[lr]squo;/g, "'")
    .replace(/&[lr]dquo;/g, '"')
    .replace(/&hellip;/g, "…");
}

const BOILERPLATE_RX = new RegExp(
  [
    // Comercial / suscripción / navegación
    "advertisement",
    "suscrib",
    "subscribe",
    "sign[- ]?up",
    "iniciar sesi[oó]n",
    "register",
    "newsletter",
    "cookie",
    "pol[ií]tica de privacidad",
    "privacy",
    "all rights reserved",
    "todos los derechos",
    "read (this|more)",
    "más noticias",
    "\\brelated\\b",
    "art[ií]culos relacionados",
    "\\bshare\\b",
    "compartir",
    "\\bfollow\\b",
    "sigue(nos)?",
    "report an error",
    "avisos publicidad",
    "ver comentarios",
    "deja tu comentari",
    "guarda mi nombre",
    "registrarse para comentar",
    "inicia sesi[oó]n",
    "\\blogin\\b",
    "we may earn",
    "earn (a )?commission",
    "comisi[oó]n",
    "chosen by",
    "seleccionado por nuestro equipo",
    "through our links",
    "por nuestros enlaces",
    "every (item|product)",
    "each product",
    "cada producto",
    "best-\\w*selling",
    "bestsellers",
    // Widgets de compartir / boletines
    "escrib[eí] a continuaci[oó]n",
    "correo de la persona",
    "envi[aá]r(le)? este art[ií]culo",
    "envíele este artículo",
    "env\\w* este art[ií]culo",
    "comparte esta",
    "comparte este",
    "compartir esta nota",
    "envíala",
    "whatsapp",
    "\\btelegram\\b",
    "\\bfacebook\\b",
    "\\binstagram\\b",
    "publicaci[oó]n compartida",
    "ver esta publicaci",
    "^vea:\\b",
    "getty images",
    // Widgets de resumen con IA de portales
    "resumen (normal|detallado|breve)",
    "hecho (con|por) (ia|una inteligencia)",
    "generado con ia",
    "si tienes (alguna |cualquier )?duda",
    "te invitamos a leer",
    "leer el art[ií]culo completo",
    "leer la nota completa",
    "continúe leyendo",
    "continu[eé] leyendo",
    // Créditos de fotos y personalizaciones típicas
    "foto(s)?:",
    "crédito(s)? de la imagen",
    "credit: image",
    "precio referencial",
    "tomado de",
    "tomada de",
    "traducci[oó]n propia",
    "contenido exclusivo",
    "©\\s*\\d{4}",
    "copyright",
    // Cajas de contacto/errores y promos cruzadas
    "reportar un error",
    "reporte enviado",
    "recibimos la informaci",
    "nos enviaste",
    "te invitamos a dejarnos",
    "es opcional",
    "haz clic",
    "\\bclic aqu[ií]\\b",
    "click here",
    "no dejes de leer",
    "más de (pulzo|infobae|universal)",
    "tambi[eé]n (puede|te) (puede )?interesar",
    "le puede interesar",
    "encuentra m[aá]s (contenido|noticias)",
    "tome nota",
  ].join("|"),
  "i",
);

/** Extrae los párrafos del cuerpo de una nota (HTML → texto limpio). */
function extractParagraphs(html: string): string[] {
  const out: string[] = [];
  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<nav[\s\S]*?<\/nav>/gi, "")
    .replace(/<footer[\s\S]*?<\/footer>/gi, "")
    .replace(/<form[\s\S]*?<\/form>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "");
  const pMatches = cleaned.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi);
  for (const m of pMatches) {
    const text = decodeEntities(
      m[1]
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim(),
    );
    if (text.length < 45 || text.length > 1400) continue;
    if (/^\d+\.$/.test(text)) continue;
    if (BOILERPLATE_RX.test(text)) continue;
    out.push(text);
    if (out.length >= 16) break;
  }
  return out;
}

/** Descarga la nota original: devuelve su og:image y el texto completo del cuerpo. */
export async function fetchPageData(
  pageUrl: string,
): Promise<{ ogImage: string | null; text: string | null }> {
  try {
    const res = await fetch(pageUrl, {
      headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml,*/*" },
      signal: AbortSignal.timeout(12000),
      redirect: "follow",
    });
    if (!res.ok) return { ogImage: null, text: null };
    if (!String(res.headers.get("content-type") ?? "").includes("html"))
      return { ogImage: null, text: null };
    const buf = await res.arrayBuffer();
    let html = new TextDecoder("utf-8", { fatal: false }).decode(buf);
    // Páginas en ISO-8859-1/windows-1252: si el meta lo declara, re-decodificar
    // para evitar mojibake (práctica con carácter de reemplazo).
    if (/charset=["']?(?:iso-8859-1|windows-1252|latin)/i.test(html.slice(0, 3000))) {
      try {
        html = new TextDecoder("windows-1252").decode(buf);
      } catch {
        /* se conserva UTF-8 */
      }
    }
    const m =
      html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ??
      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i) ??
      html.match(
        /<meta[^>]+name=["'](?:twitter:image|twitter:image:src)["'][^>]+content=["']([^"']+)["']/i,
      );
    const ogImage = m ? decodeEntities(new URL(m[1], pageUrl).href) : null;
    const paras = extractParagraphs(html);
    const text = paras.length >= 2 ? paras.join("\n\n") : null;
    return { ogImage, text };
  } catch {
    return { ogImage: null, text: null };
  }
}

/** Extrae la primera imagen del ítem RSS (enclosure / media:content / media:thumbnail / <img> en el texto). */
function extractImage(it: Parsed, contentRaw: string | null): string | null {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const anyItem = it as any;
  const fromMedia = (mc: unknown): string | null => {
    if (!mc) return null;
    const first = Array.isArray(mc) ? mc[0] : mc;
    if (typeof first === "string") return /^https?:\/\//.test(first) ? first : null;
    const attrs = (first ?? {}) as Record<string, unknown>;
    const raw = (attrs.$ ?? attrs) as Record<string, unknown>;
    const u = raw.url;
    return typeof u === "string" && /^https?:\/\//.test(u) ? u : null;
  };
  let u = fromMedia(anyItem["media:content"]) ?? fromMedia(anyItem["media:thumbnail"]);
  if (
    !u &&
    anyItem.enclosure?.url &&
    String(anyItem.enclosure.type ?? "image").startsWith("image")
  ) {
    u = String(anyItem.enclosure.url);
  }
  if (!u && contentRaw) {
    const m = contentRaw.match(/<img[^>]+src=["']?(https?:\/\/[^"'\s>]+)/i);
    if (m) u = m[1];
  }
  return u ? decodeEntities(u) : null;
}

/* Dominios que responden 200 a crawlers pero bloquean a navegadores
 *  reales (hotlink protection): sus fotos se verían rotas en la web. */
const HOTLINK_BLOCKED_DOMAINS = ["assets.soycarmin.com"];

/** Verifica que una URL sirva de verdad una imagen (código 200 + content-type
 *  image/*: evita portadas rotas por hotlink-blocked, borradas o redirects). */
async function checkImage(u: string): Promise<boolean> {
  try {
    if (HOTLINK_BLOCKED_DOMAINS.includes(new URL(u).hostname)) return false;
  } catch {
    return false;
  }
  const controller = new AbortController();
  try {
    const res = await fetch(u, {
      method: "HEAD",
      headers: { "User-Agent": UA, Accept: "image/*,*/*" },
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(6000)]),
    });
    if (res.ok) {
      const ct = (res.headers.get("content-type") ?? "").toLowerCase();
      return ct.startsWith("image/") || ct === "" || ct.startsWith("application/octet-stream");
    }
    if ([403, 404, 410, 400, 500, 501, 502, 503].includes(res.status)) return false;
    return false;
  } catch {
    return false;
  } finally {
    controller.abort();
  }
}

/** Elige una imagen de portada VERIFICADA entre las candidatas (imagen del
 *  RSS y og:image de la nota). Devuelve null si ninguna carga como imagen.
 *  Exportada para el motor de la agenda (todo evento exige portada). */
export async function resolveImage(
  candidatesIn: Array<string | null | undefined>,
): Promise<string | null> {
  const candidates = candidatesIn.filter(
    (u): u is string => typeof u === "string" && /^https?:\/\//.test(u),
  );
  const seen = new Set<string>();
  for (const u of candidates) {
    const key = u.split("#")[0];
    if (seen.has(key)) continue;
    seen.add(key);
    if (await checkImage(u)) return u;
  }
  return null;
}

/** Palabras clave de pertinencia global (glamor/gente life). */
const RELEVANT_MUST_HAVE = false; // los feeds ya vienen curados por fuente

/** Temas ajenos al portal (relleno de portales generales): se descartan antes de clasificar. */
const TOPIC_SKIP_RX = new RegExp(
  [
    "hor[óo]scopo",
    "lluvia de meteoros|lluvias de estrellas",
    "lavarropas?\\b|lavavajillas?\\b",
    "\\bameba\\b",
    "mochila de emergencia",
    "empresas para el talento",
    // Gastronomía y turismo ya NO se saltan: tienen sus propias categorías
    // ('gastronomia' y 'turismo'); solo se excluyen notas de salud/nutrición.
    "telva living|decoraci[óo]n|interiorismo|\\bsof[áa]\\b",
    "wikip[ée]dia|efem[ée]rides",
    // Salud, nutrición, ciencia y consumo (estudios médicos: no es glamour)
    "alimentaci[óo]n|nutrici[óo]n|prote[íi]nas?\\b|vitamina|colesterol|diabetes|hipertensi[óo]n",
    "salud mental|contagios?\\b|epidemiolog|\\bvirus\\b",
    "\\bpediatr|alimentaci[óo]n infantil|gatear",
    "salud integrativa|\\bpsicolog|\\bterapias alternativas",
    "libros que|\\bnovela\\b de|club de lectura",
    "mercurio retr[óo]grado|astrolog[íi]a|\\bzodiaco\\b|carta natal",
    // Clima, sociedad, política y economía de portada generalista
    "terremoto|sismo|hurac[áa]n|inundaci[óo]n|apag[óo]n nacional",
    "elecci[óo]nes?\\b|electoral|diputad|sentenc",
    "inflaci[óo]n|impuesto|salario m[íi]nimo|subsidio",
    // Tecnología de gadgets; la IA no se excluye (hay notas de certámenes que la citan)
    "iphone|chatgpt|\\bgpt\\b|criptomonedas?",
    // Decoración, ejercicio genérico y enología de banquetes: secciones satélite de HOLA/Elle
    "\\bviviendas?\\b|casa de campo|\\breforma integral\\b",
    "fen[óo]meno literario",
  ].join("|"),
  "i",
);

/** Categorización por palabras clave del TITULAR (listas precisas, en orden de prioridad). */
const CATEGORY_RULES: Array<{ slug: string; words: string[]; rx?: RegExp }> = [
  {
    slug: "miss-universo",
    words: [
      "miss universo",
      "miss universe",
      "mis universo",
      "miss mundo",
      "miss internacional",
      "miss grand",
      "miss supranacional",
      "miss teen",
      "miss earth",
      "miss españa",
      "miss colombia",
      "miss méxico",
      "miss venezuela",
      "miss argentina",
      "miss brasil",
      "señorita colombia",
      "señorita méxico",
      "señorita universo",
      "nuestra belleza",
      "certamen de belleza",
      "reinado de belleza",
      "reina de belleza",
      "corona de miss",
      "tiara de miss",
      "banda de miss",
      "traje nacional",
      "traje típico",
      "fátima bosch",
      "osmel sousa",
      "miss universe organization",
    ],
  },
  {
    slug: "moda",
    words: [
      "moda",
      "fashion",
      "desfile",
      "pasarela",
      "alfombra roja",
      "red carpet",
      "colección",
      "couture",
      "outfit",
      "estilista",
      "stylist",
      "estilismo",
      "diseñador",
      "diseñadora",
      "semana de la moda",
      "street style",
      "shop the look",
      "vestido",
      "vestidos",
      "falda",
      "faldas",
      "blusa",
      "camisa",
      "camiseta",
      "chaqueta",
      "abrig",
      "bolso",
      "bolsos",
      "zapato",
      "sandalia",
      "botas",
      "jeans",
      "tacones",
      "zapatillas",
      " cárdigan",
      "lencería",
      "bikini",
      "bañador",
      "denim",
      "sastre",
      "sastrería",
      "atelier",
      "armario",
      "estilo de",
      "modelo",
      "tendencia",
      "tendencias",
      "lujos",
      "luxury",
    ],
  },
  {
    slug: "belleza",
    words: [
      "belleza",
      "beauty",
      "maquillaje",
      "makeup",
      "skincare",
      "cosmética",
      "cosmetica",
      "fragancia",
      "perfume",
      "peinado",
      "mascarilla",
      "mascarillas",
      "retinol",
      "sérum",
      "serum",
      "cirugía estética",
      "dermatolog",
      "cabello",
      "\\bpelo\\b",
      "cutis",
      "arrugas",
      "esmalte de uñas",
      "\\bu[ñn]as\\b",
      "manicura",
      "pedicura",
      "depilación",
      "rutina de piel",
      "antiarrugas",
      "hidratante",
      "acné",
      "ojeras",
      "cejas",
      "pestañas",
      "acondicionador",
      "protector solar",
      "spf",
      "bronceado",
      "bálsamo",
      "exfoliación",
      "gel de limpieza",
      // Piel, antiedad y cosmética científica (llegaban a celebridades por defecto)
      "\\bpiel\\b",
      "\\bcanas\\b",
      "canosa",
      "encanec",
      "antioxidante",
      "rejuvenec",
      "antiedad",
      "hialur[óo]nico",
      "col[áa]geno",
      "b[óo]tox",
      "botox",
      "queratina",
      "keratina",
      "celulitis",
      "champ[úu]",
      "shampoo",
      "alaciado",
      "alisado",
      "\\bmechas\\b",
      "balayage",
      "tric[óo]log",
      "\\btinte\\b",
      "\\bmanchas\\b",
      "\\bporos\\b",
      "contorno de ojos",
      "rutina facial",
      "fotoprotecci",
      "bronceador",
      "esteticista",
      "[ée]tico dermatol",
      "m[eé]dico est[eé]tic",
      "peluquer",
      "peluquería",
      "cirujano est[eé]tic",
      "cirujana est[eé]tic",
      "\\btinte\\b",
      "\\bmanchas\\b",
      "\\bporos\\b",
      "contorno de ojos",
      "rutina facial",
      "fotoprotecci",
      "bronceador",
      "esteticista",
      "peluquer",
      "peluquería",
      "cosmetolog",
      "cosmética natural",
      "limpieza facial",
      "hidrataci[óo]n de la piel",
    ],
  },
  // ── Secciones «Más» (menú desplegable del header) ──
  {
    slug: "turismo",
    words: [
      "turismo",
      "turístico",
      "destino",
      "escapada",
      "crucero",
      "vacaciones",
      "itinerario",
      "travesía",
      "hospedarte",
      "hotel",
      "hoteles",
      "resort",
      "retiros? de yoga",
      "visitar ",
      "ermita",
      "golf de españa",
      "refugio de ",
      "viaje en barco",
      "vía verde",
      "playas",
      "¿qué ver ",
      "aire libre",
    ],
  },
  {
    slug: "gastronomia",
    words: [
      "gastronom",
      "receta",
      "restaurante",
      "asador\\b",
      "chef",
      "cocina",
      "cocinero",
      "menú semanal",
      "vinícola",
      "\\bvino\\b|\\bvinos\\b|cata de",
      "pastelería",
      "obrador",
      "postre",
      "panader",
      "huesos de santo",
      "michelin",
      "platos de cuchara",
      "degustac",
      "tapas",
      "bar de ",
      "menú de",
      "almuerzo|\\bcomida\\b|\\bcena\\b",
    ],
  },
  {
    slug: "celebridades",
    words: [
      "celebridad",
      "actriz",
      "actor",
      "cantante",
      "estrella",
      "influencer",
      "instagram",
      "tiktok",
      "escándalo",
      "romance",
      "divorcio",
      "separación",
      "novio",
      "novia",
      "pareja",
      "boda",
      "embarazada",
      "embarazo",
      "príncipe",
      "princesa",
      "reina letizia",
      "felipe vi",
      "casa real",
      // La Casa de los Famosos y realities
      "casa de los famosos",
      "lcdlf",
      "la casa de los famosos",
    ],
  },
];

function categorize(text: string): string | null {
  // Las palabras admiten sintaxis regex (\b, alternancias); se compilan una vez.
  for (const rule of CATEGORY_RULES) {
    if (!rule.rx) rule.rx = new RegExp(rule.words.join("|"), "i");
    if (rule.rx.test(text)) return rule.slug;
  }
  return null;
}

const COUNTRY_LABELS: Record<string, string> = {
  MX: "México",
  US: "Estados Unidos",
  CO: "Colombia",
  ES: "España",
  AR: "Argentina",
  CL: "Chile",
  PE: "Perú",
  VE: "Venezuela",
  PR: "Puerto Rico",
};

function normTitle(t: string): string {
  return stripHtml(t)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Los feeds de Bing News enlazan vía apiclick.aspx?...&url=<real>: decodifica a la URL del medio. */
function resolveBingLink(link: string): string {
  try {
    if (/bing\.com\/(news\/.*|.*apiclick)/i.test(link)) {
      const u = new URL(link);
      const target = u.searchParams.get("url");
      if (target && /^https?:\/\//.test(target)) return target;
    }
  } catch {
    /* URL inválida: se queda la original */
  }
  return link;
}

export interface IngestResult {
  itemsSeen: number;
  generated: number;
  skippedDupes: number;
  skippedOld: number;
  /** Notas que no se publicaron por carecer de imagen verificada (crítico). */
  skippedNoImage: number;
  /** Notas que no se publicaron por carecer de cuerpo real (crítico). */
  skippedNoBody: number;
  errors: string[];
}

/** Coste de texto real de un cuerpo (párrafos, hechos y citas). */
export function bodyCharCount(
  body: Array<{ type: string; text?: string; items?: string[] }>,
): number {
  return body
    .map((b) =>
      b.type === "facts" || b.type === "list" ? (b.items ?? []).join(" ") : (b.text ?? ""),
    )
    .join(" ")
    .replace(/\s+/g, " ")
    .trim().length;
}

export async function runIngestion(): Promise<IngestResult> {
  const db = await dbWrite();

  const result: IngestResult = {
    itemsSeen: 0,
    generated: 0,
    skippedDupes: 0,
    skippedOld: 0,
    skippedNoImage: 0,
    skippedNoBody: 0,
    errors: [],
  };

  const deadline = Date.now() + EDITION_BUDGET_MS;
  const { count: publishedToday, error: countError } = await db
    .from("ge_articles")
    .select("id", { count: "exact", head: true })
    .eq("status", "published")
    .gte("created_at", bogotaDayStart());
  if (countError) throw new Error(`No se pudo verificar el cupo diario: ${countError.code}`);
  const capacity = editionCapacity(publishedToday ?? 0);

  // 1) Feeds activos + mapa de categorías
  const { data: feedsRaw, error: feedsError } = await db
    .from("ge_feeds")
    .select("*")
    .eq("active", true)
    .order("id");
  if (feedsError) throw new Error(`No se pudieron leer los feeds: ${feedsError.code}`);
  const feeds = (feedsRaw ?? []) as unknown as Feed[];
  const { data: catsRaw, error: catsError } = await db.from("ge_categories").select("id, slug");
  if (catsError) throw new Error(`No se pudieron leer las categorías: ${catsError.code}`);
  const cats = (catsRaw ?? []) as unknown as Array<{ id: string; slug: string }>;
  const catBySlug = new Map<string, string>(cats.map((c) => [c.slug, c.id]));

  // 2) URLs ya publicadas (dedupe histórico)
  const { data: existingUrls } = await db
    .from("ge_articles")
    .select("source_url")
    .order("created_at", { ascending: false })
    .limit(2000);
  const seenUrls = new Set<string>(
    (existingUrls ?? []).flatMap((r) => (r.source_url ? [r.source_url] : [])),
  );

  // Titulares recientes para dedupe difuso por título (48 h)
  const since48h = new Date(Date.now() - MAX_ITEM_AGE_H * 3600000).toISOString();
  const { data: recent } = await db
    .from("ge_articles")
    .select("title")
    .gte("created_at", since48h)
    .limit(500);
  const recentTitles = new Set<string>((recent ?? []).map((r) => normTitle(r.title)));

  // Dedupe agresivo anti-repetición: arranques de lead ya publicados (48 h).
  // Dos notas distintas que abran igual se consideran la misma historia.
  const { data: recentLeadRows } = await db
    .from("ge_articles")
    .select("lead")
    .gte("created_at", since48h)
    .limit(700);
  const recentLeads = new Set<string>(
    (recentLeadRows ?? []).flatMap((r) => {
      const nk = normTitle(String(r.lead ?? "")).slice(0, 70);
      return nk.length >= 20 ? [nk] : [];
    }),
  );

  const cutoff = Date.now() - MAX_ITEM_AGE_H * 3600000;

  // Gather headlines before selecting winners: RSS response order must not dictate the edition.
  const sourceOrder = rotateSources(feeds).sort(
    (a, b) => sourceGeography(a.country) - sourceGeography(b.country),
  );
  const candidates: Array<{
    feed: Feed;
    item: Parsed;
    geography: number;
    topic: number;
    timestamp: number;
  }> = [];
  let nextSource = 0;
  const discoveryDeadline = Math.min(deadline - 60000, Date.now() + 40000);
  await Promise.all(
    Array.from({ length: Math.min(4, sourceOrder.length) }, async () => {
      while (nextSource < sourceOrder.length && Date.now() < discoveryDeadline && capacity > 0) {
        const feed = sourceOrder[nextSource++];
        try {
          const isBing = feed.url.includes("bing.com");
          if (isBing) await new Promise((r) => setTimeout(r, 1200));
          const parsed = await fetchFeed(feed.url, UA).catch(async (err) => {
            if (!isBing) throw err;
            await new Promise((r) => setTimeout(r, 2500));
            return fetchFeed(feed.url, UA);
          });
          const items = (parsed.items ?? []).slice(0, 100);
          result.itemsSeen += items.length;
          for (const item of items) {
            const title = stripHtml(item.title ?? "");
            const rank = editorialPriority(title, feed.country);
            if (!rank.eligible || TOPIC_SKIP_RX.test(title)) continue;
            const timestamp = Date.parse(item.isoDate ?? item.pubDate ?? "");
            candidates.push({
              feed,
              item,
              ...rank,
              timestamp: Number.isFinite(timestamp) ? timestamp : 0,
            });
          }
          await db
            .from("ge_feeds")
            .update({ last_fetched_at: new Date().toISOString(), last_error: null })
            .eq("id", feed.id);
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          result.errors.push(`${feed.name}: ${msg}`);
          await db
            .from("ge_feeds")
            .update({ last_fetched_at: new Date().toISOString(), last_error: msg.slice(0, 500) })
            .eq("id", feed.id);
        }
      }
    }),
  );
  candidates.sort(
    (a, b) => a.geography - b.geography || a.topic - b.topic || b.timestamp - a.timestamp,
  );
  feedLoop: for (const { feed, item: it } of candidates) {
    if (result.generated >= capacity || Date.now() >= deadline) break;
    try {
      const link = resolveBingLink(it.link ?? "");
      const title = stripHtml(it.title ?? "");
      if (!link || !title) continue;

      // ítem viejo
      const itemDate = it.isoDate ?? it.pubDate;
      const ts = itemDate ? new Date(itemDate).getTime() : NaN;
      if (!Number.isNaN(ts) && ts < cutoff) {
        result.skippedOld++;
        continue;
      }

      // dedupe por URL
      if (seenUrls.has(link)) {
        result.skippedDupes++;
        continue;
      }

      // dedupe por titular normalizado reciente
      const nTitle = normTitle(title);
      if (recentTitles.has(nTitle)) {
        result.skippedDupes++;
        continue;
      }

      const contentRaw =
        (it["content:encoded"] as string) ?? it.content ?? it.contentSnippet ?? null;

      // Los feeds de Google News agregan el medio al final del titular:
      // "Titular - ABC Noticias" → medio real para atribución verídica.
      let sourceName = feed.name;
      let titleText = title;
      if (/google news/i.test(feed.name)) {
        const mSrc = title.match(/^(.*\S)\s+[-–—]\s+([^-]{2,50})$/u);
        if (mSrc?.[1] && mSrc[2]) {
          titleText = mSrc[1].trim();
          sourceName = mSrc[2].trim();
        }
      }

      const catSlug = categorize(titleText) ?? "celebridades";
      if (!catBySlug.has(catSlug)) continue;

      // Descarga la nota original UNA sola vez: imagen + texto completo.
      const page = await fetchPageData(link);

      // CRÍTICO: toda nota publicada exige imagen de portada VERIFICADA.
      // Si ni el RSS ni la og:image de la nota cargan como imagen, la nota
      // no se publica (bajo ninguna circunstancia sale sin foto).
      const coverImage = await resolveImage([extractImage(it, contentRaw), page.ogImage]);
      if (!coverImage) {
        result.skippedNoImage++;
        continue;
      }

      const feedItem: FeedItem = {
        title: titleText,
        content: contentRaw,
        link,
        pubDate: itemDate ? new Date(itemDate) : new Date(),
        sourceName,
        categoryName: feed.name, // la categoría real se decide en categorize()
        extraText: page.text,
      };

      // Relleno ajeno al portal (horóscopos, deco, recetas, viajes…): fuera.
      if (TOPIC_SKIP_RX.test(titleText)) {
        continue;
      }

      const draft: DraftArticle | null = rewriteItem(feedItem);
      if (!draft) {
        result.skippedDupes++;
        continue;
      }

      // CRÍTICO 2: toda nota publicada exige CUERPO real — nunca vacío ni
      // una nota de una sola línea. Menos de 2 bloques o 300 caracteres de
      // texto útil = no se publica (la revista y el detalle necesitan texto).
      if (draft.body.length < 2 || bodyCharCount(draft.body) < 300) {
        result.skippedNoBody++;
        continue;
      }

      // Dedupe por arranque de lead: ninguna nota nueva debe abrirse
      // igual a una ya publicada (aunque provenga de otro medio).
      const leadKey = normTitle(draft.lead).slice(0, 70);
      if (recentLeads.has(leadKey)) {
        result.skippedDupes++;
        continue;
      }

      // Clasificación SOLO por titular: el cuerpo de la página arrastraba
      // menciones lejanas (una «tendencia» en una receta la volvía moda).
      // La Casa de los Famosos: prioridad editorial (noticias calientes del
      // reality suben a titular y encabezan celebridades).
      let impact = draft.impact;
      if (/casa de los famosos|lcdlf/i.test(titleText)) impact = Math.max(impact, 5);
      const categoryId = catBySlug.get(catSlug) ?? null;

      // dedupe de slug (muy raro colisión por sufijo hash, pero por si acaso)
      const slug = finalizeSlug(draft.slug, link);
      // La antigüedad se valida con la fecha RSS; esta fecha pertenece a nuestra publicación.
      const publishedAt = new Date();
      const { data: insRows, error: insertError } = await db
        .from("ge_articles")
        .upsert(
          {
            slug,
            title: draft.title,
            lead: draft.lead,
            body: draft.body,
            image_url: coverImage,
            category_id: categoryId,
            status: "published",
            is_headline: impact >= 4,
            impact,
            source_name: sourceName,
            source_url: link,
            published_at: publishedAt.toISOString(),
          },
          { ignoreDuplicates: true },
        )
        .select("id");
      if (insertError?.code === "23514" && insertError.message.includes("GE_PUBLICATION_LIMIT")) {
        result.errors.push(
          `Cupo de publicación alcanzado: máximo 5 cada 30 minutos y ${dailyNewsLimit()} al día.`,
        );
        break feedLoop;
      }
      if (insertError && insertError.code !== "23505")
        throw new Error(`No se pudo insertar la noticia: ${insertError.code}`);
      if (!insRows || insRows.length === 0) {
        result.skippedDupes++;
        continue;
      } // slug o URL duplicados

      seenUrls.add(link);
      recentTitles.add(nTitle);
      if (leadKey.length >= 20) recentLeads.add(leadKey);

      result.generated++;

      await db
        .from("ge_feeds")
        .update({ last_fetched_at: new Date().toISOString(), last_error: null })
        .eq("id", feed.id);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      result.errors.push(`${feed.name}: ${msg}`);
      await db
        .from("ge_feeds")
        .update({ last_fetched_at: new Date().toISOString(), last_error: msg.slice(0, 500) })
        .eq("id", feed.id);
    }
  }

  // 3) Auditoría de la corrida
  const { error: auditError } = await db.from("ge_ingest_runs").insert({
    items_seen: result.itemsSeen,
    generated: result.generated,
    skipped_dupes: result.skippedDupes,
    skipped_old: result.skippedOld,
    skipped_no_image: result.skippedNoImage,
    skipped_no_body: result.skippedNoBody,
    errors: result.errors,
    target: MAX_NEWS_PER_RUN,
  });

  if (auditError) throw new Error(`No se pudo registrar la ejecución: ${auditError.code}`);
  return result;
}

/** Capacity estimate, bounded by the current day's publication quota. */
export function estimateDailyCapacity(feedCount: number, itemsPerFeedPerFetch: number): number {
  return Math.min(dailyNewsLimit(), feedCount * itemsPerFeedPerFetch * 48); // 48 revisiones/día; limitado por el cupo efectivo
}

export function countryLabel(code: string | null | undefined): string | null {
  if (!code) return null;
  return COUNTRY_LABELS[code] ?? code;
}

export function seedHash(input: string): number {
  return hashSeed(input || slugify("glamour"));
}
