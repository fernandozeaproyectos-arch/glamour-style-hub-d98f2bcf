import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, TrendingUp } from "lucide-react";
import { getHomeArticles } from "@/lib/articles.functions";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ArticleCard, type ArticleCardData } from "@/components/ArticleCard";
import { HeroSlider } from "@/components/HeroSlider";
import { InstagramFeed } from "@/components/InstagramFeed";
import { TrendingStrip } from "@/components/TrendingStrip";
import { PageantsSection } from "@/components/PageantsSection";
import { NewsletterPremium } from "@/components/NewsletterPremium";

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
      { title: "Glamour & Estilo · Revista digital premium de Moda, Belleza y Celebridades" },
      { name: "description", content: "Moda, belleza, celebridades, lifestyle y certámenes internacionales. La revista digital de referencia en español." },
      { property: "og:title", content: "Glamour & Estilo" },
      { property: "og:description", content: "Las historias que definen el estilo, cada día." },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(homeQuery),
  component: HomePage,
});

const SECTION_TITLES: Record<string, { kicker: string; title: string; italic: string }> = {
  moda: { kicker: "Fashion", title: "El", italic: "estilo" },
  belleza: { kicker: "Beauty", title: "Ritual de", italic: "belleza" },
  celebridades: { kicker: "Celebridades", title: "Las", italic: "estrellas" },
  glamour: { kicker: "Lifestyle", title: "El", italic: "lifestyle" },
  turismo: { kicker: "Travel", title: "Destinos de", italic: "lujo" },
};

function getSection(sections: CategorySection[], slug: string) {
  return sections.find((s) => s.category.slug === slug);
}

function HomePage() {
  const { data } = useSuspenseQuery(homeQuery);
  const slider = data.slider as ArticleCardData[];
  const sections = data.sections as CategorySection[];

  // Flatten todos los artículos para "Últimas Noticias" y "Populares"
  const allArticles = sections.flatMap((s) => s.articles);
  const latest = [...allArticles]
    .sort((a, b) => +new Date(b.published_at) - +new Date(a.published_at))
    .slice(0, 8);
  const popular = [...allArticles].slice(0, 5);

  const beauty = getSection(sections, "belleza");
  const fashion = getSection(sections, "moda");
  const lifestyle = getSection(sections, "glamour") ?? getSection(sections, "turismo");
  const celebSection = getSection(sections, "celebridades");

  // Editorial principal asimétrico: usar primer artículo de celebridades o moda
  const editorial = celebSection?.articles[0] ?? fashion?.articles[0] ?? slider[0];
  const editorialSide = (celebSection?.articles ?? fashion?.articles ?? []).slice(1, 3);

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SiteHeader transparentOnTop />
      <main className="flex-1">
        {/* HERO FULLSCREEN */}
        <HeroSlider articles={slider} />

        {/* TRENDING STRIP */}
        <TrendingStrip articles={slider.slice(0, 6)} />

        {/* EDITORIAL PRINCIPAL — asimétrico 7/5 */}
        {editorial && (
          <section className="py-24 sm:py-32 bg-ivory">
            <div className="mx-auto max-w-7xl px-4 sm:px-6">
              <div className="flex items-end justify-between mb-12 gap-8">
                <div>
                  <span className="eyebrow">Editorial Principal</span>
                  <h2 className="mt-5 font-display font-medium text-4xl sm:text-6xl tracking-[-0.02em] text-ink leading-[1.02]">
                    La <span className="italic text-gold-deep">historia</span> de la semana
                  </h2>
                </div>
                <div className="hidden md:block divider-gold w-40" />
              </div>

              <div className="grid lg:grid-cols-12 gap-8 lg:gap-12">
                <div className="lg:col-span-7 reveal-up">
                  <ArticleCard article={editorial} variant="hero" priority />
                </div>
                <div className="lg:col-span-5 flex flex-col gap-8 reveal-up-2">
                  {editorialSide.map((a) => (
                    <ArticleCard key={a.slug} article={a} variant="compact" />
                  ))}
                  {editorialSide.length === 0 && (
                    <p className="font-display italic text-muted-foreground">
                      Más historias muy pronto.
                    </p>
                  )}
                  <Link to="/$category" params={{ category: editorial.category_slug }} className="btn-luxe self-start mt-2">
                    Más en {editorial.category_slug} <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ÚLTIMAS NOTICIAS + sidebar populares */}
        <section className="py-24 sm:py-32 bg-cream">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="text-center mb-16">
              <span className="eyebrow">Al día</span>
              <h2 className="mt-5 font-display font-medium text-5xl sm:text-6xl tracking-[-0.02em] text-ink">
                Últimas <span className="italic text-gold-deep">noticias</span>
              </h2>
              <div className="divider-gold mt-6 max-w-xs mx-auto" />
            </div>

            <div className="grid lg:grid-cols-3 gap-12">
              <div className="lg:col-span-2 grid sm:grid-cols-2 gap-8">
                {latest.slice(0, 6).map((a) => (
                  <ArticleCard key={a.slug} article={a} />
                ))}
              </div>

              <aside className="lg:col-span-1">
                <div className="sticky top-28 bg-white rounded-[20px] p-7 shadow-[var(--shadow-soft)] border border-border">
                  <div className="flex items-center gap-2 eyebrow !text-gold-deep mb-6">
                    <TrendingUp size={14} /> Populares
                  </div>
                  <div>
                    {popular.map((a) => (
                      <ArticleCard key={a.slug} article={a} variant="list" />
                    ))}
                  </div>
                </div>
              </aside>
            </div>
          </div>
        </section>

        {/* ESPECIAL CERTÁMENES */}
        <PageantsSection />

        {/* BEAUTY */}
        {beauty && <CategoryBlock section={beauty} alt={false} />}

        {/* FASHION */}
        {fashion && <CategoryBlock section={fashion} alt={true} />}

        {/* LIFESTYLE */}
        {lifestyle && <CategoryBlock section={lifestyle} alt={false} />}

        {/* INSTAGRAM 3x3 */}
        <InstagramFeed />

        {/* NEWSLETTER */}
        <NewsletterPremium />
      </main>
      <SiteFooter />
    </div>
  );
}

function CategoryBlock({ section, alt }: { section: CategorySection; alt: boolean }) {
  const meta = SECTION_TITLES[section.category.slug] ?? {
    kicker: section.category.name,
    title: section.category.name,
    italic: "",
  };
  const [featured, ...rest] = section.articles;
  const grid = rest.slice(0, 3);

  return (
    <section className={`py-24 sm:py-32 ${alt ? "bg-cream" : "bg-ivory"}`}>
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="text-center mb-16">
          <span className="eyebrow">{meta.kicker}</span>
          <h2 className="mt-5 font-display font-medium text-5xl sm:text-6xl lg:text-7xl tracking-[-0.02em] text-ink leading-[1.02]">
            {meta.title} {meta.italic && <span className="italic text-gold-deep">{meta.italic}</span>}
          </h2>
          {section.category.description && (
            <p className="mt-4 font-display italic text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto">
              {section.category.description}
            </p>
          )}
          <div className="divider-gold mt-8 max-w-xs mx-auto" />
        </div>

        {featured && (
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-14 mb-14">
            <div className="lg:col-span-7 reveal-up">
              <ArticleCard article={featured} variant="hero" />
            </div>
            <div className="lg:col-span-5 flex flex-col gap-8 reveal-up-2">
              {grid.slice(0, 2).map((a) => (
                <ArticleCard key={a.slug} article={a} variant="compact" />
              ))}
            </div>
          </div>
        )}

        {grid.length > 2 && (
          <div className="grid gap-8 sm:grid-cols-3 pt-10 border-t border-border">
            {grid.slice(2).map((a) => (
              <ArticleCard key={a.slug} article={a} />
            ))}
          </div>
        )}

        <div className="mt-14 flex justify-center">
          <Link to="/$category" params={{ category: section.category.slug }} className="btn-luxe">
            Ver toda la sección <ArrowRight size={14} />
          </Link>
        </div>
      </div>
    </section>
  );
}
