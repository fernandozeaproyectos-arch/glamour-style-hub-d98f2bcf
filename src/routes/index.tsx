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

        {sections.map((section, idx) => (
          <section
            key={section.category.slug}
            className={`py-16 sm:py-20 ${idx % 2 === 1 ? "bg-secondary" : ""}`}
          >
            <div className="mx-auto max-w-7xl px-4">
              <div className="flex items-end justify-between mb-10 border-b border-border pb-5">
                <div>
                  <span className="eyebrow">Sección</span>
                  <h2 className="mt-2 font-display text-3xl sm:text-4xl lg:text-5xl text-gold-deep">
                    {section.category.name}
                  </h2>
                </div>
                <Link
                  to="/$category"
                  params={{ category: section.category.slug }}
                  className="hidden sm:inline-flex items-center gap-2 text-xs uppercase tracking-widest text-foreground/70 hover:text-gold-deep transition-colors"
                >
                  Ver todo <ArrowRight size={14} />
                </Link>
              </div>
              <div className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
                {section.articles.map((a) => (
                  <ArticleCard key={a.slug} article={a} />
                ))}
              </div>
              <div className="mt-8 sm:hidden">
                <Link
                  to="/$category"
                  params={{ category: section.category.slug }}
                  className="inline-flex items-center gap-2 text-xs uppercase tracking-widest text-foreground/70 hover:text-gold-deep"
                >
                  Ver todo {section.category.name} <ArrowRight size={14} />
                </Link>
              </div>
            </div>
          </section>
        ))}

        <InstagramFeed />
      </main>
      <SiteFooter />
    </div>
  );
}
