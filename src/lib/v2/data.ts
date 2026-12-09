/* ============================================================
   Consultas públicas 2.0 — SOLO SERVIDOR (loaders y server
   functions). Portado de postgres.js a Lovable Cloud.
   ============================================================ */
import { dbRead } from "@/lib/v2/db.server";
import { searchFilter } from "@/lib/v2/search";
import type { Article, Category, EventRow } from "@/lib/v2/types";
import { restoreLegacyArticle } from "./legacy-articles";

const ARTICLE_COLS =
  "id, slug, title, lead, body, image_url, category_id, status, is_headline, impact, source_name, source_url, published_at, created_at, updated_at";

export async function getCategories(): Promise<Category[]> {
  const { data, error } = await dbRead()
    .from("ge_categories")
    .select("*")
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return (data ?? []) as unknown as Category[];
}

export async function getCategoryBySlug(slug: string): Promise<Category | null> {
  const { data, error } = await dbRead()
    .from("ge_categories")
    .select("*")
    .eq("slug", slug)
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return (data as unknown as Category) ?? null;
}

export async function getHeadline(): Promise<Article | null> {
  const { data, error } = await dbRead()
    .from("ge_articles")
    .select(ARTICLE_COLS)
    .eq("status", "published")
    .lte("published_at", new Date().toISOString())
    .eq("is_headline", true)
    .order("published_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return (data as unknown as Article) ?? null;
}

export async function getLatest({
  limit = 20,
  offset = 0,
  categoryId,
}: {
  limit?: number;
  offset?: number;
  categoryId?: string;
}): Promise<Article[]> {
  let q = dbRead()
    .from("ge_articles")
    .select(ARTICLE_COLS)
    .eq("status", "published")
    .lte("published_at", new Date().toISOString())
    .order("published_at", { ascending: false })
    .order("id", { ascending: true })
    .range(offset, offset + limit - 1);
  if (categoryId) q = q.eq("category_id", categoryId);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as unknown as Article[];
}

export async function getArticleBySlug(slug: string): Promise<Article | null> {
  const { data, error } = await dbRead()
    .from("ge_articles")
    .select(ARTICLE_COLS)
    .eq("slug", slug)
    .eq("status", "published")
    .lte("published_at", new Date().toISOString())
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (data) return data as unknown as Article;
  // A v2 draft/withdrawn row must never be replaced by an older public copy.
  const { data: existing, error: existingError } = await dbRead()
    .from("ge_articles").select("id").eq("slug", slug).limit(1).maybeSingle();
  if (existingError) throw existingError;
  if (existing) return null;
  const { data: legacy, error: legacyError } = await dbRead()
    .from("articles")
    .select("id,slug,title,excerpt,content,cover_image_url,source_name,source_url,published_at,created_at,is_published,publication_mode,review_status")
    .eq("slug", slug).eq("is_published", true).eq("review_status", "published")
    .in("publication_mode", ["original", "authorized", "official"])
    .lte("published_at", new Date().toISOString()).limit(1).maybeSingle();
  if (legacyError) throw legacyError;
  return legacy ? restoreLegacyArticle(legacy, slug) : null;
}

export async function getUpcomingEvents(
  opts: {
    limit?: number;
    offset?: number;
    country?: string;
    city?: string;
    cities?: string[];
    venue?: string;
    search?: string;
  } = {},
): Promise<EventRow[]> {
  const { limit = 12, offset = 0, country, city, cities, venue, search } = opts;
  const now = new Date().toISOString();
  const baseCols =
    "id,slug,title,description,starts_at,ends_at,country,city,venue,category,ticket_url,source_name,source_url,image_url,is_featured";
  const query = (advanced: boolean) => {
    let q = dbRead()
      .from("ge_events")
      .select(
        advanced
          ? baseCols +
              ",agenda_timezone,agenda_date_precision,agenda_starts_on,agenda_visible_until,agenda_status,agenda_image_credit,agenda_image_license,agenda_image_source,agenda_image_caption"
          : baseCols,
      );
    q = advanced
      ? q
          .or(
            `agenda_visible_until.gte.${now},and(agenda_visible_until.is.null,starts_at.gte.${now})`,
          )
          .eq("agenda_status" as never, "scheduled")
      : q.gte("starts_at", now);
    if (country) q = q.eq("country", country);
    if (city) q = q.ilike("city", city.replace(/[\\%_]/g, "\\$&"));
    if (cities?.length) q = q.in("city", cities.slice(0, 15));
    if (venue) q = q.ilike("venue", venue.replace(/[\\%_]/g, "\\$&"));
    if (search) {
      const filter = searchFilter(search, ["title", "description", "city", "venue"]);
      if (filter) q = q.or(filter);
    }
    return q
      .order("starts_at", { ascending: true })
      .order("id", { ascending: true })
      .range(offset, offset + limit - 1);
  };
  let { data, error } = await query(true);
  // The homepage remains available while the additive SQL installation is pending.
  if (error && ["42703", "PGRST204"].includes(error.code)) ({ data, error } = await query(false));
  if (error) throw error;
  return (data ?? []) as unknown as EventRow[];
}

export async function getEventBySlug(slug: string): Promise<EventRow | null> {
  const { data, error } = await dbRead()
    .from("ge_events")
    .select("*")
    .eq("slug", slug)
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return (data as unknown as EventRow) ?? null;
}

/** Public search is bounded, date-aware and uses the same RLS client as the public pages. */
export async function searchArticles(q: string, offset: number, limit: number): Promise<Article[]> {
  const filter = searchFilter(q, ["title", "lead"]);
  if (!filter) return [];
  const { data, error } = await dbRead()
    .from("ge_articles")
    .select(ARTICLE_COLS)
    .eq("status", "published")
    .lte("published_at", new Date().toISOString())
    .or(filter)
    .order("published_at", { ascending: false })
    .order("id", { ascending: true })
    .range(offset, offset + limit - 1);
  if (error) throw error;
  return (data ?? []) as unknown as Article[];
}
