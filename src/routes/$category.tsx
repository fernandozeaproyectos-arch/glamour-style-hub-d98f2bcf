import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { getArticlesByCategory, resolveLegacyPath } from "@/lib/articles.functions";

import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { type ArticleCardData } from "@/components/ArticleCard";
import { VogueCard } from "@/components/VogueSection";
import { getRenderableArticleImage, recoverArticleImage } from "@/lib/article-images";

const categoryQuery = (category: string) =>
  queryOptions({
    queryKey: ["category", category],
    queryFn: () => getArticlesByCategory({ data: { category } }),
  });

export const Route = createFileRoute("/$category")({
  head: ({ params }) => {
    const label = params.category.charAt(0).toUpperCase() + params.category.slice(1);
    const title = `${label} · Glamour & Estilo`;
    const description = `Las últimas noticias y tendencias de ${label.toLowerCase()} en Glamour & Estilo.`;
    const canonicalUrl = `https://glamouryestilo.com/${params.category}`;
    const image = "https://storage.googleapis.com/gpt-engineer-file-uploads/b3Z8moyjIvOo6jtHPVmhPjrJ5sm1/social-images/social-1779997664077-WhatsApp_Image_2026-05-27_at_12.48.08_AM.webp";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: canonicalUrl },
        { property: "og:type", content: "website" },
        { property: "og:image", content: image },
        { property: "og:image:secure_url", content: image },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
        { name: "twitter:image", content: image },
      ],
      links: [{ rel: "canonical", href: canonicalUrl }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name: title,
            description,
            url: canonicalUrl,
            inLanguage: "es",
            isPartOf: {
              "@type": "WebSite",
              name: "Glamour & Estilo",
              url: "https://glamouryestilo.com",
            },
          }),
        },
      ],
    };
  },
  loader: async ({ context, params }) => {
    const legacy = async (): Promise<never> => {
      // Puede tratarse de una URL del sitio anterior: intentamos un 301 real.
      const { target } = await resolveLegacyPath({ data: { path: params.category } });
      if (target) throw redirect({ href: target, statusCode: 301 });
      throw notFound();
    };
    // Las secciones usan slugs cortos; algo más largo es una URL heredada.
    if (params.category.length > 40) return legacy();
    const data = await context.queryClient.ensureQueryData(categoryQuery(params.category));
    if (!data.category) return legacy();
    return data;
  },


  component: CategoryPage,
});

function CategoryPage() {
  const { category } = Route.useParams();
  const { data } = useSuspenseQuery(categoryQuery(category));
  const articles = data.articles as ArticleCardData[];
  const [hero, ...rest] = articles;
  const heroImg = hero ? getRenderableArticleImage(hero) : "";

  return (
    <div className="min-h-screen flex flex-col bg-ivory">
      <SiteHeader />
      <main className="flex-1">
        {/* Cabecera de categoría estilo Vogue: simple, generosa, sobre fondo claro */}
        <section className="bg-ivory pt-12 sm:pt-16 pb-2">
          <div className="mx-auto max-w-[1400px] px-5 sm:px-8 text-center">
            <span className="vogue-eyebrow tracking-[0.32em]">Sección</span>
            <h1 className="mt-5 font-display font-normal text-5xl sm:text-7xl lg:text-[88px] leading-[0.95] tracking-[-0.02em] text-ink">
              {data.category?.name}
            </h1>
            {data.category?.description && (
              <p className="mt-7 font-display italic text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto leading-snug">
                {data.category.description}
              </p>
            )}
            <div className="mt-10 mx-auto h-px w-24 bg-ink/80" />
          </div>
        </section>

        {articles.length === 0 ? (
          <section className="vogue-section">
            <div className="mx-auto max-w-2xl px-5 text-center">
              <p className="font-display italic text-xl text-muted-foreground py-16">
                Aún no hay historias publicadas en esta sección. Vuelve pronto.
              </p>
            </div>
          </section>
        ) : (
          <>
            {/* Pieza editorial principal */}
            {hero && (
              <section className="vogue-section bg-ivory">
                <div className="mx-auto max-w-[1400px] px-5 sm:px-8">
                  <div className="vogue-rule" />
                  <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-start">
                    <a
                      href={`/articulo/${hero.slug}`}
                      className="vogue-card group lg:col-span-8 block"
                    >
                      <div className="vogue-card-img" style={{ aspectRatio: "16 / 10" }}>
                        <img
                          src={heroImg}
                          alt={hero.cover_image_alt ?? hero.title}
                          loading="eager"
                          onError={(event) => recoverArticleImage(event.currentTarget, hero)}
                        />
                      </div>
                    </a>
                    <div className="lg:col-span-4 lg:pt-4">
                      <span className="vogue-eyebrow">{data.category?.name}</span>
                      <h2 className="mt-4 font-display text-3xl sm:text-4xl lg:text-[42px] leading-[1.08] tracking-[-0.01em] text-ink">
                        <a
                          href={`/articulo/${hero.slug}`}
                          className="hover:text-gold-deep transition-colors"
                        >
                          {hero.title}
                        </a>
                      </h2>
                      {hero.excerpt && (
                        <p className="mt-5 font-display italic text-lg leading-snug text-muted-foreground line-clamp-4">
                          {hero.excerpt}
                        </p>
                      )}
                      <div className="vogue-meta mt-6">
                        POR {hero.author.toUpperCase()}
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Grid completo de artículos */}
            {rest.length > 0 && (
              <section className="vogue-section bg-ivory">
                <div className="mx-auto max-w-[1400px] px-5 sm:px-8">
                  <div className="vogue-rule" />
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-7 gap-y-12">
                    {rest.map((a) => (
                      <VogueCard key={a.slug} article={a} />
                    ))}
                  </div>
                </div>
              </section>
            )}
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
