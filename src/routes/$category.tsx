import { createFileRoute, notFound } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { getArticlesByCategory } from "@/lib/articles.functions";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { type ArticleCardData } from "@/components/ArticleCard";
import { VogueCard } from "@/components/VogueSection";

const categoryQuery = (category: string) =>
  queryOptions({
    queryKey: ["category", category],
    queryFn: () => getArticlesByCategory({ data: { category } }),
  });

export const Route = createFileRoute("/$category")({
  head: ({ params }) => {
    const label = params.category.charAt(0).toUpperCase() + params.category.slice(1);
    return {
      meta: [
        { title: `${label} · Glamour & Estilo` },
        { name: "description", content: `Las últimas noticias y tendencias de ${label.toLowerCase()} en Glamour & Estilo.` },
        { property: "og:title", content: `${label} · Glamour & Estilo` },
      ],
      links: [{ rel: "canonical", href: `/${params.category}` }],
    };
  },
  loader: async ({ context, params }) => {
    const data = await context.queryClient.ensureQueryData(categoryQuery(params.category));
    if (!data.category) throw notFound();
    return data;
  },
  component: CategoryPage,
});

function CategoryPage() {
  const { category } = Route.useParams();
  const { data } = useSuspenseQuery(categoryQuery(category));
  const articles = data.articles as ArticleCardData[];
  const [hero, ...rest] = articles;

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
                        {hero.cover_image_url && /^https?:\/\//i.test(hero.cover_image_url) ? (
                          <img
                            src={hero.cover_image_url}
                            alt={hero.cover_image_alt ?? hero.title}
                            loading="eager"
                          />
                        ) : (
                          <div className="h-full w-full bg-[linear-gradient(135deg,#f7f1e6,#efe6d3)] flex items-center justify-center p-10">
                            <span className="font-display italic text-ink/60 text-2xl text-center line-clamp-4">{hero.title}</span>
                          </div>
                        )}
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
