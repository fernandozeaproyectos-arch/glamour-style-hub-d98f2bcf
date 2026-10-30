/* ============================================================
   Funciones de servidor públicas 2.0 — datos para loaders.
   ============================================================ */
import { createServerFn } from '@tanstack/react-start';
import {
  getCategories, getCategoryBySlug, getHeadline, getLatest,
  getArticleBySlug, getUpcomingEvents, getEventBySlug,
} from '@/lib/v2/data';
import { ensureLatestMagazine } from '@/lib/v2/revista';

export const getLayoutData = createServerFn({ method: 'GET' }).handler(async () => {
  try {
    return { categories: await getCategories() };
  } catch {
    return { categories: [] };
  }
});

export const getHomeData = createServerFn({ method: 'GET' }).handler(async () => {
  const [categories, headline, latest, events] = await Promise.all([
    getCategories(),
    getHeadline(),
    getLatest({ limit: 20 }),
    getUpcomingEvents({ limit: 4, country: 'MX' }),
  ]);
  return { categories, headline, latest, events };
});

export const getArticlePage = createServerFn({ method: 'GET' })
  .inputValidator((slug: string) => slug)
  .handler(async ({ data: slug }) => {
    const article = await getArticleBySlug(slug);
    if (!article) return null;
    const [categories, related] = await Promise.all([
      getCategories(),
      getLatest({ limit: 4, categoryId: article.category_id }),
    ]);
    return { article, categories, related: related.filter((a) => a.slug !== slug).slice(0, 3) };
  });

export const getCategoryPage = createServerFn({ method: 'GET' })
  .inputValidator((slug: string) => slug)
  .handler(async ({ data: slug }) => {
    const category = await getCategoryBySlug(slug);
    if (!category) return null;
    const articles = await getLatest({ limit: 30, categoryId: category.id });
    return { category, articles };
  });

export const getAgendaPage = createServerFn({ method: 'GET' })
  .inputValidator((country?: string) => country)
  .handler(async ({ data: country }) => {
    const events = await getUpcomingEvents({ limit: 60, country: country || undefined });
    return { events };
  });

export const getEventPage = createServerFn({ method: 'GET' })
  .inputValidator((slug: string) => slug)
  .handler(async ({ data: slug }) => {
    const event = await getEventBySlug(slug);
    if (!event) return null;
    const more = await getUpcomingEvents({ limit: 4, country: event.country ?? undefined });
    return { event, more: more.filter((e) => e.slug !== slug).slice(0, 3) };
  });

export const getRevistaData = createServerFn({ method: 'GET' }).handler(async () => {
  const magazine = await ensureLatestMagazine();
  return { magazine };
});
