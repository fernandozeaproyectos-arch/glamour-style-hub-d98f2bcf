import { createFileRoute, notFound, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { getArticleBySlug } from "@/lib/articles.functions";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ArticleCard, type ArticleCardData } from "@/components/ArticleCard";
import { getRenderableArticleImage, recoverArticleImage } from "@/lib/article-images";
import { absoluteRouteUrl, articleShareImageUrl } from "@/lib/seo";
import { NewsletterPremium } from "@/components/NewsletterPremium";


const articleQuery = (slug: string) => queryOptions({
  queryKey: ["article", slug],
  queryFn: () => getArticleBySlug({ data: { slug } }),
});

const EDITORIAL_SIGNATURE = /Redacción Glamour\s*(?:&|y)\s*Estilo/gi;

function visibleAuthor(author: string | null | undefined): string {
  return String(author ?? "").replace(EDITORIAL_SIGNATURE, "").replace(/^[\s,·—-]+|[\s,·—-]+$/g, "").trim();
}

function visibleContent(content: string | null | undefined): string {
  return String(content ?? "")
    .replace(EDITORIAL_SIGNATURE, "")
    .replace(/<strong>\s*,?\s*con información de/gi, "<strong>Fuente:")
    .replace(/<p>\s*<\/p>/gi, "");
}

export const Route = createFileRoute("/articulo/$slug")({
  head: ({ loaderData }: { loaderData?: { article?: any } }) => {
    const a = loaderData?.article;
    if (!a) return { meta: [{ title: "Artículo · Glamour & Estilo" }] };
    const absoluteImage = articleShareImageUrl(a.slug);
    const canonicalUrl = absoluteRouteUrl(`/articulo/${a.slug}`);
    const imageAlt = a.cover_image_alt ?? a.title;
    const publishedAt = a.published_at;
    const isExcerpt = a.publication_mode === "excerpt";
    const author = visibleAuthor(a.author);
    const plainBody = visibleContent(a.content).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
    return {
      meta: [
        { title: `${a.title} · Glamour & Estilo` },
        { name: "description", content: a.excerpt },
        ...(author ? [{ name: "author", content: author }] : []),
        { property: "og:type", content: "article" },
        { property: "og:title", content: a.title },
        { property: "og:description", content: a.excerpt },
        { property: "og:url", content: canonicalUrl },
        { property: "og:site_name", content: "Glamour & Estilo" },
        { property: "og:image", content: absoluteImage },
        { property: "og:image:secure_url", content: absoluteImage },
        { property: "og:image:type", content: "image/jpeg" },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        { property: "og:image:alt", content: imageAlt },
        { property: "article:published_time", content: publishedAt },
        { property: "article:modified_time", content: publishedAt },
        { property: "article:section", content: a.category_slug },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: a.title },
        { name: "twitter:description", content: a.excerpt },
        { name: "twitter:image", content: absoluteImage },
        { name: "twitter:image:alt", content: imageAlt },
        ...(isExcerpt ? [{ name: "robots", content: "noindex, follow" }] : []),
      ],
      links: [{ rel: "canonical", href: canonicalUrl }],
      scripts: isExcerpt ? [] : [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "NewsArticle",
            headline: a.title,
            description: a.excerpt,
            image: [absoluteImage],
            mainEntityOfPage: {
              "@type": "WebPage",
              "@id": canonicalUrl,
            },
            datePublished: publishedAt,
            dateModified: publishedAt,
            inLanguage: "es",
            ...(author ? { author: { "@type": "Person", name: author } } : {}),
            publisher: {
              "@type": "Organization",
              name: "Glamour & Estilo",
              logo: {
                "@type": "ImageObject",
                url: "https://glamouryestilo.com/__l5e/assets-v1/3a9433c9-4297-4aa6-9fa9-4c5180a5dc15/logo-square.png",
                width: 512,
                height: 512,
              },
            },
            articleSection: a.category_slug,
            articleBody: plainBody.slice(0, 5000),
          }),
        },
      ],
    };
  },
  loader: async ({ context, params }) => {
    const data = await context.queryClient.ensureQueryData(articleQuery(params.slug));
    if (!data.article) throw notFound();
    return data;
  },
  component: ArticlePage,
});

function formatDate(d: string) {
  return new Date(d).toLocaleDateString("es-ES", {
    day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  });
}

function ArticlePage() {
  const { slug } = Route.useParams();
  const { data } = useSuspenseQuery(articleQuery(slug));
  const a = data.article!;
  const related = data.related as ArticleCardData[];
  const relatedTopics = data.relatedTopics ?? [];
  const personalities = data.personalities ?? [];
  const coverImage = getRenderableArticleImage(a);
  const author = visibleAuthor(a.author);
  const content = visibleContent(a.content);


  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SiteHeader />
      <main className="flex-1">
        <article>
          {/* Hero */}
          <header className="mx-auto max-w-4xl px-4 pt-12 pb-8 text-center">
            <Link
              to="/$category" params={{ category: a.category_slug }}
              className="eyebrow hover:opacity-70"
            >
              {a.category_slug}
            </Link>
            <h1 className="mt-4 font-display text-4xl sm:text-6xl leading-[1.05]">
              {a.title}
            </h1>
            {a.subtitle && (
              <p className="mt-6 font-serif-editorial text-xl sm:text-2xl text-muted-foreground italic">
                {a.subtitle}
              </p>
            )}
            <div className="mt-8 text-xs uppercase tracking-widest text-muted-foreground">
              {author ? `${author} · ` : ""}{formatDate(a.published_at)} · {a.reading_minutes} min lectura
            </div>
          </header>

          {coverImage && (
            <div className="mx-auto max-w-5xl px-4">
              <div className="w-full bg-ink overflow-hidden shadow-[var(--shadow-luxe)] aspect-[4/3] sm:aspect-[3/2] lg:aspect-[3/2] max-h-[90vh]">
                <img
                  src={coverImage}
                  alt={a.cover_image_alt ?? a.title}
                  onError={(event) => recoverArticleImage(event.currentTarget, a)}
                  className="w-full h-full object-contain object-center"
                  width={1920} height={1280}
                />
              </div>
            </div>
          )}


          <div
            className="mx-auto max-w-2xl px-4 py-16 article-prose"
            dangerouslySetInnerHTML={{ __html: content }}
          />

          <aside className="mx-auto mb-12 max-w-2xl border border-border bg-secondary px-5 py-4 text-sm leading-relaxed text-muted-foreground">
            Glamour &amp; Estilo publica contenidos propios y cobertura elaborada a partir de fuentes oficiales, información verificable y medios reconocidos. Cuando utilizamos información de terceros, identificamos y enlazamos la fuente original. Los derechos de los materiales externos pertenecen a sus respectivos titulares.
          </aside>


          {a.tags?.length > 0 && (
            <div className="mx-auto max-w-2xl px-4 pb-12 flex flex-wrap gap-2">
              {a.tags.map((t: string) => (
                <span key={t} className="text-xs uppercase tracking-widest border border-border px-3 py-1.5 text-muted-foreground">
                  {t}
                </span>
              ))}
            </div>
          )}

          {/* Recirculación: hubs temáticos y fichas de las protagonistas */}
          {(relatedTopics.length > 0 || personalities.length > 0) && (
            <div className="mx-auto max-w-2xl px-4 pb-16 space-y-6">
              {relatedTopics.length > 0 && (
                <div>
                  <span className="eyebrow">Sigue el tema</span>
                  <div className="mt-3 flex flex-wrap gap-3">
                    {relatedTopics.map((t) => (
                      <Link
                        key={t.slug}
                        to="/coberturas/$topic"
                        params={{ topic: t.slug }}
                        className="text-xs uppercase tracking-widest border border-foreground px-4 py-2 hover:bg-foreground hover:text-background transition-colors"
                      >
                        {t.name}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
              {personalities.length > 0 && (
                <div>
                  <span className="eyebrow">Quién es quién</span>
                  <div className="mt-3 flex flex-wrap gap-4">
                    {personalities.map((p) => (
                      <Link
                        key={p.slug}
                        to="/personalidades/$slug"
                        params={{ slug: p.slug }}
                        className="flex items-center gap-3 group"
                      >
                        {p.cover_image_url && (
                          <img
                            src={p.cover_image_url}
                            alt={p.name}
                            loading="lazy"
                            className="h-12 w-12 object-cover rounded-full"
                          />
                        )}
                        <span className="text-sm group-hover:underline">{p.name}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </article>

        <NewsletterPremium source="articulo" />


        {related.length > 0 && (
          <section className="bg-secondary py-20">
            <div className="mx-auto max-w-7xl px-4">
              <div className="mb-12 text-center">
                <span className="eyebrow">Sigue leyendo</span>
                <h2 className="mt-2 font-display text-4xl">Historias relacionadas</h2>
              </div>
              <div className="grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-4">
                {related.map((r) => <ArticleCard key={r.slug} article={r} />)}
              </div>
            </div>
          </section>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
