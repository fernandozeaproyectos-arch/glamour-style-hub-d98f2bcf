/* ============================================================
   Acciones del admin 2.0 — server functions protegidas por la
   cookie firmada del admin. Portado de las server actions de
   Next.js a Lovable Cloud.
   ============================================================ */
import { createServerFn } from '@tanstack/react-start';
import { dbWrite } from '@/lib/v2/db.server';
import { requireAdmin } from '@/lib/v2/auth.server';
import { slugify } from '@/lib/v2/ingest/text';
import type { BodyBlock } from '@/lib/v2/types';

const maybe = (v: string) => (v.trim() === '' ? null : v.trim());

function parseBody(rawBody: string): BodyBlock[] {
  const blocks: BodyBlock[] = [];
  if (!rawBody.trim()) return blocks;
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
  return blocks;
}

/* ─────────────── ARTÍCULOS ─────────────── */
export const createArticle = createServerFn({ method: 'POST' })
  .inputValidator((formData: FormData) => formData)
  .handler(async ({ data: formData }) => {
    await requireAdmin();
    const title = String(formData.get('title') ?? '').trim();
    if (!title) return { ok: false };
    const slug = `${slugify(title)}-${Math.random().toString(36).slice(2, 6)}`.slice(0, 90);
    const blocks = parseBody(String(formData.get('body') ?? ''));
    const status = String(formData.get('status') ?? 'published');
    const db = await dbWrite();
    const { error } = await db.from('ge_articles').insert({
      slug,
      title,
      lead: maybe(String(formData.get('lead') ?? '')),
      body: blocks,
      image_url: maybe(String(formData.get('image_url') ?? '')),
      category_id: maybe(String(formData.get('category_id') ?? '')),
      status,
      is_headline: String(formData.get('is_headline')) === 'on',
      impact: Number(formData.get('impact') ?? 3) || 3,
      source_name: 'Redacción manual',
      published_at: status === 'published' ? new Date().toISOString() : null,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const setArticleStatus = createServerFn({ method: 'POST' })
  .inputValidator((formData: FormData) => formData)
  .handler(async ({ data: formData }) => {
    await requireAdmin();
    const id = String(formData.get('id'));
    const status = String(formData.get('status'));
    if (!['draft', 'published', 'archived'].includes(status)) return { ok: false };
    const db = await dbWrite();
    const patch: Record<string, unknown> = { status };
    if (status === 'published') patch.published_at = new Date().toISOString();
    const { error } = await db.from('ge_articles').update(patch as never).eq('id', id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteArticle = createServerFn({ method: 'POST' })
  .inputValidator((formData: FormData) => formData)
  .handler(async ({ data: formData }) => {
    await requireAdmin();
    const db = await dbWrite();
    const { error } = await db.from('ge_articles').delete().eq('id', String(formData.get('id')));
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const toggleHeadline = createServerFn({ method: 'POST' })
  .inputValidator((formData: FormData) => formData)
  .handler(async ({ data: formData }) => {
    await requireAdmin();
    const db = await dbWrite();
    const { error } = await db
      .from('ge_articles')
      .update({ is_headline: String(formData.get('is_headline')) === 'true' })
      .eq('id', String(formData.get('id')));
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const updateArticle = createServerFn({ method: 'POST' })
  .inputValidator((formData: FormData) => formData)
  .handler(async ({ data: formData }) => {
    await requireAdmin();
    const id = String(formData.get('id'));
    const title = String(formData.get('title') ?? '').trim();
    const status = String(formData.get('status') ?? 'draft');
    const rawBody = String(formData.get('body') ?? '');

    const patch: Record<string, unknown> = {
      title,
      lead: maybe(String(formData.get('lead') ?? '')),
      status,
      impact: Number(formData.get('impact') ?? 3) || 3,
      is_headline: String(formData.get('is_headline')) === 'on',
      category_id: maybe(String(formData.get('category_id') ?? '')),
      image_url: maybe(String(formData.get('image_url') ?? '')),
      updated_at: new Date().toISOString(),
    };
    if (rawBody.trim()) patch.body = parseBody(rawBody);

    const db = await dbWrite();
    const { error } = await db.from('ge_articles').update(patch as never).eq('id', id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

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
    starts_at: starts ? new Date(starts).toISOString() : null,
    ends_at: ends ? new Date(ends).toISOString() : null,
    country: maybe(String(formData.get('country') ?? '')),
    city: maybe(String(formData.get('city') ?? '')),
    venue: maybe(String(formData.get('venue') ?? '')),
    category: maybe(String(formData.get('category') ?? '')),
    ticket_url: maybe(String(formData.get('ticket_url') ?? '')),
    is_featured: String(formData.get('is_featured')) === 'on',
  };
}

export const createEvent = createServerFn({ method: 'POST' })
  .inputValidator((formData: FormData) => formData)
  .handler(async ({ data: formData }) => {
    await requireAdmin();
    const p = eventPayload(formData);
    const db = await dbWrite();
    const { error } = await db.from('ge_events').insert(p);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const updateEvent = createServerFn({ method: 'POST' })
  .inputValidator((formData: FormData) => formData)
  .handler(async ({ data: formData }) => {
    await requireAdmin();
    const id = String(formData.get('id'));
    const p = eventPayload(formData);
    const db = await dbWrite();
    const { slug: _slug, ...patch } = p;
    const { error } = await db.from('ge_events').update(patch as never).eq('id', id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteEvent = createServerFn({ method: 'POST' })
  .inputValidator((formData: FormData) => formData)
  .handler(async ({ data: formData }) => {
    await requireAdmin();
    const db = await dbWrite();
    const { error } = await db.from('ge_events').delete().eq('id', String(formData.get('id')));
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* ─────────────── FUENTES RSS ─────────────── */
export const createFeed = createServerFn({ method: 'POST' })
  .inputValidator((formData: FormData) => formData)
  .handler(async ({ data: formData }) => {
    await requireAdmin();
    const name = String(formData.get('name') ?? '').trim() || 'Fuente RSS';
    const url = String(formData.get('url') ?? '').trim();
    if (!url) return { ok: false };
    const db = await dbWrite();
    const { error } = await db.from('ge_feeds').upsert({
      name,
      url,
      category_id: maybe(String(formData.get('category_id') ?? '')),
      country: maybe(String(formData.get('country') ?? '')),
      active: true,
    }, { onConflict: 'url', ignoreDuplicates: true });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const toggleFeed = createServerFn({ method: 'POST' })
  .inputValidator((formData: FormData) => formData)
  .handler(async ({ data: formData }) => {
    await requireAdmin();
    const db = await dbWrite();
    const { error } = await db
      .from('ge_feeds')
      .update({ active: String(formData.get('active')) === 'true' })
      .eq('id', String(formData.get('id')));
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteFeed = createServerFn({ method: 'POST' })
  .inputValidator((formData: FormData) => formData)
  .handler(async ({ data: formData }) => {
    await requireAdmin();
    const db = await dbWrite();
    const { error } = await db.from('ge_feeds').delete().eq('id', String(formData.get('id')));
    if (error) throw new Error(error.message);
    return { ok: true };
  });
