import { rankHomeNews } from "./ingest/home-priority";
/* ============================================================
   Funciones de servidor públicas 2.0 — datos para loaders.
   ============================================================ */
import { createServerFn } from "@tanstack/react-start";
import { dbRead } from "@/lib/v2/db.server";
import {
  getCategories,
  getCategoryBySlug,
  getLatest,
  getArticleBySlug,
  getUpcomingEvents,
  getEventBySlug,
  searchArticles,
} from "@/lib/v2/data";
import { normalizeSearch, searchFilter, SEARCH_PAGE_SIZE } from "@/lib/v2/search";
import { ensureLatestMagazine } from "@/lib/v2/revista";
import { currentVisitorArea } from "./agenda/location.server";
import { nearbyEvents } from "./agenda/nearby.server";
import { agendaAreaFilter } from "./agenda/area-filter";

export const getLayoutData = createServerFn({ method: "GET" }).handler(async () => {
  try {
    return { categories: await getCategories() };
  } catch {
    return { categories: [] };
  }
});

export const getHomeData = createServerFn({ method: "GET" }).handler(async () => {
  const area = currentVisitorArea();
  const [categories, candidates, events] = await Promise.all([
    getCategories(),
    getLatest({ limit: 250 }),
    nearbyEvents(area, 4),
  ]);
  const latest = rankHomeNews(candidates).slice(0, 20);
  const headline = latest[0] ?? null;
  return { categories, headline, latest, events, area };
});

export const getArticlePage = createServerFn({ method: "GET" })
  .inputValidator((slug: string) => slug)
  .handler(async ({ data: slug }) => {
    const article = await getArticleBySlug(slug);
    if (!article) return null;
    const [categories, related] = await Promise.all([
      getCategories(),
      getLatest({ limit: 4, categoryId: article.category_id ?? undefined }),
    ]);
    return { article, categories, related: related.filter((a) => a.slug !== slug).slice(0, 3) };
  });

export const getCategoryPage = createServerFn({ method: "GET" })
  .inputValidator((input: { slug: string; page?: number }) => ({
    slug: input.slug,
    page: Number.isSafeInteger(input.page) && input.page! > 0 ? Math.min(input.page!, 100000) : 1,
  }))
  .handler(async ({ data: { slug, page } }) => {
    const category = await getCategoryBySlug(slug);
    if (!category) return null;
    const articles = await getLatest({
      limit: 31,
      offset: (page - 1) * 30,
      categoryId: category.id,
    });
    if (page > 1 && !articles.length) return null;
    return { category, articles: articles.slice(0, 30), page, hasMore: articles.length > 30 };
  });

export const getAgendaPage = createServerFn({ method: "GET" })
  .inputValidator(
    (input: {
      country?: string;
      city?: string;
      venue?: string;
      global?: boolean;
      page?: number;
    }) => ({
      country: /^[A-Z]{2}$/.test(input.country || "") ? input.country : undefined,
      city: input.city?.trim().slice(0, 120) || undefined,
      venue:
        input.venue
          ?.replace(/\s*\([^)]*\)/g, "")
          .trim()
          .slice(0, 240) || undefined,
      global: input.global === true,
      page: Number.isSafeInteger(input.page) && input.page! > 0 ? Math.min(input.page!, 10000) : 1,
    }),
  )
  .handler(async ({ data: { country, city, venue, global, page } }) => {
    const area = currentVisitorArea();
    const automatic = !global && !country && !city && !venue;
    const filterArea = agendaAreaFilter(country, city);
    const events = automatic
      ? await nearbyEvents(area, 61)
      : await getUpcomingEvents({
          limit: 61,
          offset: (page - 1) * 60,
          ...filterArea,
          venue,
        });
    return {
      events: events.slice(0, 60),
      area: automatic ? area : null,
      automatic,
      filterArea: automatic ? null : filterArea,
      hasMore: events.length > 60,
      page: automatic ? 1 : page,
    };
  });

export const getEventPage = createServerFn({ method: "GET" })
  .inputValidator((slug: string) => slug)
  .handler(async ({ data: slug }) => {
    const event = await getEventBySlug(slug);
    if (!event) return null;
    // Noticias ligadas al evento por los patrones de events.keywords.
    const kws = Array.isArray(event.keywords)
      ? event.keywords.filter((k): k is string => typeof k === "string" && k.trim().length > 2)
      : [];
    let related: Array<{
      slug: string;
      title: string;
      lead: string | null;
      image_url: string | null;
      published_at: string | null;
    }> = [];
    if (kws.length > 0) {
      const orFilter = kws
        .slice(0, 8)
        .flatMap((k) => {
          const safe = k.replace(/[%,()]/g, " ").trim();
          return [`title.ilike.%${safe}%`, `lead.ilike.%${safe}%`];
        })
        .join(",");
      const { data } = await dbRead()
        .from("ge_articles")
        .select("slug, title, lead, image_url, published_at")
        .eq("status", "published")
        .lte("published_at", new Date().toISOString())
        .or(orFilter)
        .order("published_at", { ascending: false })
        .limit(6);
      related = (data ?? []) as typeof related;
    }
    return { event, related };
  });

export const getRevistaData = createServerFn({ method: "GET" }).handler(async () => {
  const magazine = await ensureLatestMagazine();
  return { magazine };
});

export const getSearchPage = createServerFn({ method: "GET" })
  .inputValidator((input: Record<string, unknown>) => normalizeSearch(input))
  .handler(async ({ data: { q, tipo, pagina } }) => {
    const valid = Boolean(searchFilter(q, ["title"]));
    const offset = (pagina - 1) * SEARCH_PAGE_SIZE;
    const [articles, events, categories] = await Promise.all([
      valid && tipo !== "eventos"
        ? searchArticles(q, offset, SEARCH_PAGE_SIZE + 1)
        : Promise.resolve([]),
      valid && tipo !== "noticias"
        ? getUpcomingEvents({ search: q, offset, limit: SEARCH_PAGE_SIZE + 1 })
        : Promise.resolve([]),
      getCategories(),
    ]);
    return {
      articles: articles.slice(0, SEARCH_PAGE_SIZE),
      events: events.slice(0, SEARCH_PAGE_SIZE),
      categories,
      hasMore: articles.length > SEARCH_PAGE_SIZE || events.length > SEARCH_PAGE_SIZE,
      valid,
    };
  });
