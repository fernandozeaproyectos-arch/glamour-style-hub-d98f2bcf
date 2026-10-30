import { db, normRows } from '@/lib/db';
import type { Article, Category, EventRow } from '@/lib/types';

export async function getCategories(): Promise<Category[]> {
  const rows = (await db()`select * from categories order by sort_order asc`) as unknown as Category[];
  return normRows(rows);
}

export async function getCategoryBySlug(slug: string): Promise<Category | null> {
  const rows = (await db()`select * from categories where slug = ${slug} limit 1`) as unknown as Category[];
  return normRows(rows)[0] ?? null;
}

export async function getHeadline(): Promise<Article | null> {
  const rows = (await db()`
    select id, slug, title, lead, body, image_url, category_id, status, is_headline, impact,
           source_name, source_url, published_at, created_at
    from articles
    where status = 'published' and is_headline = true
    order by published_at desc
    limit 1`) as unknown as Article[];
  return normRows(rows)[0] ?? null;
}

export async function getLatest({ limit = 20, offset = 0, categoryId }: {
  limit?: number; offset?: number; categoryId?: string;
}): Promise<Article[]> {
  const rows = categoryId
    ? (await db()`
        select id, slug, title, lead, body, image_url, category_id, status, is_headline, impact,
               source_name, source_url, published_at, created_at
        from articles
        where status = 'published' and category_id = ${categoryId}::uuid
        order by published_at desc
        limit ${limit} offset ${offset}`) as unknown as Article[]
    : (await db()`
        select id, slug, title, lead, body, image_url, category_id, status, is_headline, impact,
               source_name, source_url, published_at, created_at
        from articles
        where status = 'published'
        order by published_at desc
        limit ${limit} offset ${offset}`) as unknown as Article[];
  return normRows(rows);
}

export async function getArticleBySlug(slug: string): Promise<Article | null> {
  const rows = (await db()`
    select id, slug, title, lead, body, image_url, category_id, status, is_headline, impact,
           source_name, source_url, published_at, created_at
    from articles
    where slug = ${slug} and status = 'published'
    limit 1`) as unknown as Article[];
  return normRows(rows)[0] ?? null;
}

export async function getUpcomingEvents(opts: { limit?: number; country?: string } = {}): Promise<EventRow[]> {
  const { limit = 12, country } = opts;
  const rows = country
    ? (await db()`
        select id,slug,title,description,starts_at,ends_at,country,city,venue,category,ticket_url,source_name,source_url,image_url,is_featured
        from events
        where starts_at >= now() and country = ${country}
        order by starts_at asc
        limit ${limit}`) as unknown as EventRow[]
    : (await db()`
        select id,slug,title,description,starts_at,ends_at,country,city,venue,category,ticket_url,source_name,source_url,image_url,is_featured
        from events
        where starts_at >= now()
        order by starts_at asc
        limit ${limit}`) as unknown as EventRow[];
  return normRows(rows);
}

