/* ============================================================
   Consultas públicas 2.0 — SOLO SERVIDOR (loaders y server
   functions). Portado de postgres.js a Lovable Cloud.
   ============================================================ */
import { dbRead } from "@/lib/v2/db.server";
import type { Article, Category, EventRow } from "@/lib/v2/types";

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
  return (data as unknown as Article) ?? null;
}

export async function getUpcomingEvents(
  opts: { limit?: number; country?: string } = {},
): Promise<EventRow[]> {
  const { limit = 12, country } = opts;
  let q = dbRead()
    .from("ge_events")
    .select(
      "id,slug,title,description,starts_at,ends_at,country,city,venue,category,ticket_url,source_name,source_url,image_url,is_featured",
    )
    .gte("starts_at", new Date().toISOString())
    .order("starts_at", { ascending: true })
    .limit(limit);
  if (country) q = q.eq("country", country);
  const { data, error } = await q;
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
