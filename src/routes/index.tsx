import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { getHomeArticles } from "@/lib/articles.functions";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ArticleCard, type ArticleCardData } from "@/components/ArticleCard";
import { HeroSlider } from "@/components/HeroSlider";
import { InstagramFeed } from "@/components/InstagramFeed";

interface CategoryMeta {
  slug: string;
  name: string;
  description: string | null;
}

interface CategorySection {
  category: CategoryMeta;
  articles: ArticleCardData[];
}

const homeQuery = queryOptions({
  queryKey: ["home-articles"],
  queryFn: () => getHomeArticles(),
});

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Glamour & Estilo · Moda, Belleza y Celebridades" },
      { name: "description", content: "Moda, belleza, celebridades, glamour y turismo de lujo. La revista digital de referencia en español." },
      { property: "og:title", content: "Glamour & Estilo" },
      { property: "og:description", content: "Las historias que definen el estilo, cada día." },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(homeQuery),
  component: HomePage,
});

function HomePage() {
  const { data } = useSuspenseQuery(homeQuery);
  const slider = data.slider as ArticleCardData[];
  const sections = data.sections as CategorySection[];

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SiteHeader />
      <main className="flex-1">
        <HeroSlider articles={slider} />

        {sections.map((section, idx) => {
          const [featured, ...rest] = section.articles;
          const side = rest.slice(0, 3);
          const grid = rest.slice(3, 7);
          const isAlt = idx % 2 === 1;
          return (
            <section
              key={section.category.slug}
              className={`py-20 sm:py-28 ${isAlt ? "bg-cream" : "bg-background"}`}
            >
              <div className="mx-auto max-w-7xl px-4 sm:px-6">
                {/* Section header — editorial */}
                <div className="text-center mb-14 sm:mb-20">
                  <div className="ornament">{section.category.slug.toUpperCase()}</div>
                  <h2 className="mt-5 font-display font-medium text-5xl sm:text-6xl lg:text-7xl tracking-[-0.02em] text-ink">
                    {section.category.name}
                  </h2>
                  {section.category.description && (
                    <p className="mt-4 font-serif-editorial italic text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto">
                      {section.category.description}
                    </p>
                  )}
                  <div className="divider-gold mt-8 max-w-xs mx-auto" />
                </div>

                {/* Magazine layout: featured + side stack */}
                {featured && (
                  <div className="grid lg:grid-cols-12 gap-10 lg:gap-14 mb-16">
                    <div className="lg:col-span-7">
                      <ArticleCard article={featured} variant="hero" />
                    </div>
                    <div className="lg:col-span-5 flex flex-col">
                      <span className="eyebrow mb-6">Más en {section.category.name}</span>
                      <div className="space-y-7 divide-y divide-border">
                        {side.map((a) => (
                          <div key={a.slug} className="pt-7 first:pt-0">
                            <ArticleCard article={a} variant="compact" />
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Secondary grid */}
                {grid.length > 0 && (
                  <div className="grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-4 pt-10 border-t border-border">
                    {grid.map((a) => (
                      <ArticleCard key={a.slug} article={a} />
                    ))}
                  </div>
                )}

                <div className="mt-14 flex justify-center">
                  <Link
                    to="/$category"
                    params={{ category: section.category.slug }}
                    className="btn-luxe"
                  >
                    Ver toda la sección <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            </section>
          );
        })}

        <InstagramFeed />
      </main>
      <SiteFooter />
    </div>
  );
}
