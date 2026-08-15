import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { MagazineArticle, MagazineEdition } from "@/lib/magazine";
import { type MagazineAd } from "@/lib/magazine-ads";
import { rankArticles, type DuplicateReport } from "@/lib/magazine-editorial";

function getPublicSupabase() {
  return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });
}

function stripTags(s: string): string {
  return s
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

const BOILERPLATE = [
  /continuar[áa]\s+el\s+seguimiento\s+de\s+esta\s+informaci[óo]n/i,
  /ampliar[áa]\s+la\s+cobertura\s+conforme\s+se\s+confirmen/i,
  /apareci[óo]\s+primero\s+en\s+/i,
];

/** Cuerpo completo de la nota, en párrafos de texto plano y sin repeticiones. */
function toParagraphs(body: string | null, summary: string | null): string[] {
  const raw = (body ?? "").trim();
  const parts = raw
    ? /<(p|h2|h3|h4|li|blockquote|div|br)/i.test(raw)
      ? raw.split(/<\/(?:p|h2|h3|h4|li|blockquote|div)>|<br\s*\/?>/i)
      : raw.split(/\n\s*\n/)
    : [];

  const out: string[] = [];
  const seen = new Set<string>();
  for (const part of parts) {
    const text = stripTags(part);
    if (text.length < 3) continue;
    if (BOILERPLATE.some((re) => re.test(text))) continue;
    const key = text.toLowerCase().slice(0, 140);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(text);
  }

  if (out.length) return out;
  const fallback = stripTags(raw) || (summary ?? "").trim();
  return fallback ? [fallback] : [];
}

type Row = {
  slug: string;
  title: string;
  summary: string | null;
  body: string | null;
  image_url: string | null;
  category: string | null;
  author: string | null;
  published_at: string;
};

function toMagazineArticle(r: Row): MagazineArticle {
  const paragraphs = toParagraphs(r.body, r.summary);
  const plain = paragraphs.join(" ");
  const excerpt = (r.summary?.trim() || plain).slice(0, 900);
  return {
    slug: r.slug,
    title: r.title,
    excerpt,
    body: paragraphs.length ? paragraphs : excerpt ? [excerpt] : [],
    category: r.category ?? "noticias",
    image: r.image_url,
    author: r.author ?? "Redacción Sinergia Empresarial",
    date: r.published_at.slice(0, 10),
  };
}

async function fetchRange(start: string, end: string): Promise<MagazineArticle[]> {
  const supabase = getPublicSupabase();
  const { data, error } = await supabase
    .from("news_articles")
    .select("slug,title,summary,body,image_url,category,author,published_at,author_id")
    .eq("status", "published")
    .gte("published_at", `${start}T00:00:00.000Z`)
    .lte("published_at", `${end}T23:59:59.999Z`)
    // Primero las notas propias/de colaboradores, luego las de agenda informativa.
    .order("author_id", { ascending: false, nullsFirst: false })
    .order("published_at", { ascending: false })
    .limit(40);

  if (error || !data) return [];
  const raw = (data as Row[]).map(toMagazineArticle);
  // Jerarquía editorial + eliminación de duplicados antes de cualquier uso.
  return rankArticles(raw, end).articles;
}

/** Auditoría de duplicados del periodo (panel de administración). */
export const auditRangeDuplicates = createServerFn({ method: "GET" })
  .inputValidator((d: { start: string; end: string }) => d)
  .handler(async ({ data }): Promise<DuplicateReport[]> => {
    const supabase = getPublicSupabase();
    const { data: rows } = await supabase
      .from("news_articles")
      .select("slug,title,summary,body,image_url,category,author,published_at")
      .eq("status", "published")
      .gte("published_at", `${data.start}T00:00:00.000Z`)
      .lte("published_at", `${data.end}T23:59:59.999Z`)
      .limit(60);
    if (!rows) return [];
    return rankArticles((rows as Row[]).map(toMagazineArticle), data.end).duplicates;
  });

/** Notas publicadas dentro de un rango de fechas (uso público y de administración). */
export const getArticlesInRange = createServerFn({ method: "GET" })
  .inputValidator((d: { start: string; end: string }) => d)
  .handler(async ({ data }): Promise<MagazineArticle[]> => fetchRange(data.start, data.end));

/** Ediciones publicadas, más reciente primero (kiosco). */
export const listPublishedEditions = createServerFn({ method: "GET" }).handler(
  async (): Promise<MagazineEdition[]> => {
    const supabase = getPublicSupabase();
    const { data, error } = await supabase
      .from("magazine_editions")
      .select(
        "id,edition_number,slug,title,cover_theme,cover_image_url,range_start,range_end,publish_date,status,excluded_slugs",
      )
      .eq("status", "published")
      .order("publish_date", { ascending: false })
      .limit(100);
    if (error || !data) return [];
    return data as MagazineEdition[];
  },
);

/** Anuncios contratados vigentes + anuncios de casa como relleno editorial. */
async function fetchAds(): Promise<MagazineAd[]> {
  const supabase = getPublicSupabase();
  const today = new Date().toISOString().slice(0, 10);
  const { data } = await supabase
    .from("magazine_advertisers")
    .select("id,name,image_url,logo_url,target_url,size,priority")
    .eq("active", true)
    .lte("starts_on", today)
    .gte("ends_on", today)
    .order("priority", { ascending: false })
    .limit(20);

  const contracted: MagazineAd[] = (data ?? []).map((a: any) => ({
    id: a.id,
    name: a.name,
    kicker: "Espacio comercial",
    headline: a.name,
    body: "",
    cta: "Conocer más",
    url: a.target_url,
    image_url: a.image_url,
    logo_url: a.logo_url,
    size: (["full", "half", "third", "quarter"].includes(a.size) ? a.size : "full") as MagazineAd["size"],
    house: false,
  }));

  // Solo anuncios comerciales contratados: sin autopromoción de sitios propios.
  return contracted;
}

/** Catálogo de anuncios vigentes (panel de administración y vista previa). */
export const listMagazineAds = createServerFn({ method: "GET" }).handler(
  async (): Promise<MagazineAd[]> => fetchAds(),
);

/** Edición publicada + sus notas, listo para el visor flipbook. */
export const getEditionBySlug = createServerFn({ method: "GET" })
  .inputValidator((d: { slug: string }) => d)
  .handler(
    async ({
      data,
    }): Promise<{
      edition: MagazineEdition;
      articles: MagazineArticle[];
      ads: MagazineAd[];
      prev: { slug: string; title: string } | null;
      next: { slug: string; title: string } | null;
    } | null> => {
      const supabase = getPublicSupabase();
      const { data: row, error } = await supabase
        .from("magazine_editions")
        .select(
          "id,edition_number,slug,title,cover_theme,cover_image_url,range_start,range_end,publish_date,status,excluded_slugs",
        )
        .eq("slug", data.slug)
        .eq("status", "published")
        .maybeSingle();

      if (error || !row) return null;
      const edition = row as MagazineEdition;
      const [all, ads] = await Promise.all([
        fetchRange(edition.range_start, edition.range_end),
        fetchAds(),
      ]);
      const [prevRes, nextRes] = await Promise.all([
        supabase
          .from("magazine_editions")
          .select("slug,title")
          .eq("status", "published")
          .lt("publish_date", edition.publish_date)
          .order("publish_date", { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase
          .from("magazine_editions")
          .select("slug,title")
          .eq("status", "published")
          .gt("publish_date", edition.publish_date)
          .order("publish_date", { ascending: true })
          .limit(1)
          .maybeSingle(),
      ]);

      const excluded = new Set(edition.excluded_slugs ?? []);
      return {
        edition,
        articles: all.filter((a) => !excluded.has(a.slug)),
        ads,
        prev: (prevRes.data as { slug: string; title: string } | null) ?? null,
        next: (nextRes.data as { slug: string; title: string } | null) ?? null,
      };
    },
  );
