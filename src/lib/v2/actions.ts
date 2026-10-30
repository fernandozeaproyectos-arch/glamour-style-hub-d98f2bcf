'use server';

import { revalidatePath } from 'next/cache';
import { db, maybe } from '@/lib/db';
import { slugify } from '@/lib/ingest/text';
import type { BodyBlock } from '@/lib/types';

/* ─────────────── ARTÍCULOS ─────────────── */
export async function createArticle(formData: FormData) {
  const sql = db();
  const title = String(formData.get('title') ?? '').trim();
  if (!title) return;
  const slug = `${slugify(title)}-${Math.random().toString(36).slice(2, 6)}`.slice(0, 90);

  const rawBody = String(formData.get('body') ?? '').trim();
  const blocks: BodyBlock[] = [];
  if (rawBody) {
    for (const chunk of rawBody.split(/\n\s*\n/)) {
      const lines = chunk.trim().split('\n');
      if (lines[0]?.startsWith('# ')) {
        blocks.push({ type: 'h2', text: lines[0].slice(2) });
        if (lines.length > 1) blocks.push({ type: 'p', text: lines.slice(1).join(' ') });
      } else if (lines.every((l) => l.startsWith('- '))) {
        blocks.push({ type: 'facts', items: lines.map((l) => l.slice(2)) });
      } else if (lines[0]?.startsWith('> ')) {
        blocks.push({ type: 'quote', text: lines[0].slice(2) });
      } else {
        blocks.push({ type: 'p', text: lines.join(' ') });
      }
    }
  }

  const status = String(formData.get('status') ?? 'published');
  await db()`
    insert into articles (slug, title, lead, body, image_url, category_id, status, is_headline, impact, source_name, published_at)
    values (
      ${slug},
      ${title},
      ${maybe(String(formData.get('lead') ?? ''))},
      ${sql.json(blocks)},
      ${maybe(String(formData.get('category_id') ?? ''))}::uuid,
      ${status},
      ${String(formData.get('is_headline')) === 'on'},
      ${Number(formData.get('impact') ?? 3) || 3},
      ${maybe(String(formData.get('image_url') ?? ''))},
      'Redacción manual',
      ${status === 'published' ? new Date() : null}
    )`;
  revalidatePath('/admin/noticias');
  revalidatePath('/');
}

export async function setArticleStatus(formData: FormData) {
  const id = String(formData.get('id'));
  const status = String(formData.get('status'));
  if (!['draft', 'published', 'archived'].includes(status)) return;
  await db()`update articles set status = ${status} where id = ${id}::uuid`;
  revalidatePath('/admin/noticias');
  revalidatePath('/');
}

export async function deleteArticle(formData: FormData) {
  const id = String(formData.get('id'));
  await db()`delete from articles where id = ${id}::uuid`;
  revalidatePath('/admin/noticias');
  revalidatePath('/');
}

export async function toggleHeadline(formData: FormData) {
  const id = String(formData.get('id'));
  const next = String(formData.get('is_headline')) === 'true';
  await db()`update articles set is_headline = ${next} where id = ${id}::uuid`;
  revalidatePath('/admin/noticias');
  revalidatePath('/');
}

export async function updateArticle(formData: FormData) {
  const sql = db();
  const id = String(formData.get('id'));
  const title = String(formData.get('title') ?? '').trim();
  const status = String(formData.get('status') ?? 'draft');

  let blocks: BodyBlock[] | null = null;
  const rawBody = String(formData.get('body') ?? '');
  if (rawBody.trim()) {
    try {
      // Formato simple: líneas en blanco separan párrafos; "- " al inicio = viñeta; "> " = cita.
      const parsed: BodyBlock[] = [];
      for (const chunk of rawBody.split(/\n\s*\n/)) {
        const lines = chunk.trim().split('\n');
        if (lines[0]?.startsWith('# ')) {
          parsed.push({ type: 'h2', text: lines[0].slice(2) });
          if (lines.length > 1) parsed.push({ type: 'p', text: lines.slice(1).join(' ') });
        } else if (lines.every((l) => l.startsWith('- '))) {
          parsed.push({ type: 'facts', items: lines.map((l) => l.slice(2)) });
        } else if (lines[0]?.startsWith('> ')) {
          parsed.push({ type: 'quote', text: lines[0].slice(2) });
        } else {
          parsed.push({ type: 'p', text: lines.join(' ') });
        }
      }
      blocks = parsed;
    } catch {
      // formato inválido → no se actualiza el cuerpo
    }
  }

  if (blocks) {
    await db()`
      update articles set
        title = ${title}, lead = ${maybe(String(formData.get('lead') ?? ''))},
        status = ${status}, impact = ${Number(formData.get('impact') ?? 3) || 3},
        is_headline = ${String(formData.get('is_headline')) === 'on'},
        category_id = ${maybe(String(formData.get('category_id') ?? ''))}::uuid,
        image_url = ${maybe(String(formData.get('image_url') ?? ''))},
        body = ${sql.json(blocks)},
        updated_at = now()
      where id = ${id}::uuid`;
  } else {
    await db()`
      update articles set
        title = ${title}, lead = ${maybe(String(formData.get('lead') ?? ''))},
        status = ${status}, impact = ${Number(formData.get('impact') ?? 3) || 3},
        is_headline = ${String(formData.get('is_headline')) === 'on'},
        category_id = ${maybe(String(formData.get('category_id') ?? ''))}::uuid,
        image_url = ${maybe(String(formData.get('image_url') ?? ''))},
        updated_at = now()
      where id = ${id}::uuid`;
  }
  revalidatePath('/admin/noticias');
  revalidatePath('/');
}

/* ─────────────── EVENTOS ─────────────── */
function eventPayload(formData: FormData) {
  const title = String(formData.get('title') ?? '').trim();
  const baseSlug = slugify(title) || 'evento';
  const uid = Math.random().toString(36).slice(2, 6);
  const starts = String(formData.get('starts_at') ?? '');
  const ends = String(formData.get('ends_at') ?? '');
  return {
    title,
    slug: `${baseSlug}-${uid}`.slice(0, 90),
    description: maybe(String(formData.get('description') ?? '')),
    starts_at: starts ? new Date(starts) : null,
    ends_at: ends ? new Date(ends) : null,
    country: maybe(String(formData.get('country') ?? '')),
    city: maybe(String(formData.get('city') ?? '')),
    venue: maybe(String(formData.get('venue') ?? '')),
    category: maybe(String(formData.get('category') ?? '')),
    ticket_url: maybe(String(formData.get('ticket_url') ?? '')),
    is_featured: String(formData.get('is_featured')) === 'on',
  };
}

export async function createEvent(formData: FormData) {
  const p = eventPayload(formData);
  await db()`
    insert into events (slug, title, description, starts_at, ends_at, country, city, venue, category, ticket_url, is_featured)
    values (${p.slug}, ${p.title}, ${p.description}, ${p.starts_at}, ${p.ends_at}, ${p.country},
            ${p.city}, ${p.venue}, ${p.category}, ${p.ticket_url}, ${p.is_featured})`;
  revalidatePath('/admin/eventos');
  revalidatePath('/agenda');
}

export async function updateEvent(formData: FormData) {
  const id = String(formData.get('id'));
  const p = eventPayload(formData);
  await db()`
    update events set
      title = ${p.title}, description = ${p.description}, starts_at = ${p.starts_at}, ends_at = ${p.ends_at},
      country = ${p.country}, city = ${p.city}, venue = ${p.venue}, category = ${p.category},
      ticket_url = ${p.ticket_url}, is_featured = ${p.is_featured}
    where id = ${id}::uuid`;
  revalidatePath('/admin/eventos');
  revalidatePath('/agenda');
}

export async function deleteEvent(formData: FormData) {
  const id = String(formData.get('id'));
  await db()`delete from events where id = ${id}::uuid`;
  revalidatePath('/admin/eventos');
  revalidatePath('/agenda');
}

/* ─────────────── FUENTES RSS ─────────────── */
export async function createFeed(formData: FormData) {
  const name = String(formData.get('name') ?? '').trim() || 'Fuente RSS';
  const url = String(formData.get('url') ?? '').trim();
  if (!url) return;
  await db()`
    insert into feeds (name, url, category_id, country, active)
    values (${name}, ${url}, ${maybe(String(formData.get('category_id') ?? ''))}::uuid,
            ${maybe(String(formData.get('country') ?? ''))}, true)
    on conflict (url) do nothing`;
  revalidatePath('/admin/fuentes');
}

export async function toggleFeed(formData: FormData) {
  const id = String(formData.get('id'));
  const next = String(formData.get('active')) === 'true';
  await db()`update feeds set active = ${next} where id = ${id}::uuid`;
  revalidatePath('/admin/fuentes');
}

export async function deleteFeed(formData: FormData) {
  const id = String(formData.get('id'));
  await db()`delete from feeds where id = ${id}::uuid`;
  revalidatePath('/admin/fuentes');
}
