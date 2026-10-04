import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { getHomeArticles } from "@/lib/articles.functions";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { type ArticleCardData } from "@/components/ArticleCard";
import { HeroSlider } from "@/components/HeroSlider";
import { InstagramFeed } from "@/components/InstagramFeed";
import { TrendingStrip } from "@/components/TrendingStrip";

import { NewsletterPremium } from "@/components/NewsletterPremium";
import { TripleCategoryRow } from "@/components/TripleCategoryRow";
import { VogueCard, VogueSectionHeader } from "@/components/VogueSection";
import { getRenderableArticleImage, recoverArticleImage } from "@/lib/article-images";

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
  staleTime: 5 * 60 * 1000,
});

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Glamour & Estilo · Moda y belleza latina" },
      { name: "description", content: "Moda, belleza, celebridades, lifestyle y certámenes internacionales. La revista digital de referencia en español." },
      { property: "og:title", content: "Glamour & Estilo · Moda y belleza latina" },
      { property: "og:description", content: "Las historias que definen el estilo, cada día." },
      { property: "og:url", content: "https://glamouryestilo.com/" },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "https://glamouryestilo.com/api/public/og/home.jpg" },
      { property: "og:image:secure_url", content: "https://glamouryestilo.com/api/public/og/home.jpg" },
        { property: "og:image:type", content: "image/jpeg" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: "Glamour & Estilo" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Glamour & Estilo · Moda y belleza latina" },
      { name: "twitter:description", content: "Moda, belleza, celebridades, lifestyle y certámenes internacionales." },
      { name: "twitter:image", content: "https://glamouryestilo.com/api/public/og/home.jpg" },
      { name: "twitter:image:alt", content: "Glamour & Estilo" },
    ],
    links: [{ rel: "canonical", href: "https://glamouryestilo.com/" }],
  }),

  loader: ({ context }) => context.queryClient.ensureQueryData(homeQuery),
  component: HomePage,
});

function getSection(sections: CategorySection[], slug: string) {
  return sections.find((s) => s.category.slug === slug);
}

function formatDate(d: string) {
  return new Date(d)
    .toLocaleDateString("es-ES", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    })
    .toUpperCase();
}

function HomePage() {
  const { data } = useSuspenseQuery(homeQuery);
  const slider = data.slider as ArticleCardData[];
  const sections = data.sections as CategorySection[];

  const allArticles = sections.flatMap((s) => s.articles);
  const latest = [...allArticles]
    .sort((a, b) => +new Date(b.published_at) - +new Date(a.published_at))
    .slice(0, 4);
  const popular = [...allArticles].slice(0, 5);

  const beauty = getSection(sections, "belleza");
  const fashion = getSection(sections, "moda");
  const lifestyle = getSection(sections, "glamour") ?? getSection(sections, "turismo");
  const pageants = getSection(sections, "certamenes");

  return (
    <div className="min-h-screen flex flex-col bg-ivory">
      <SiteHeader transparentOnTop />
      <main className="flex-1">
        {/* HERO FULLSCREEN — intacto por petición del usuario */}
        <HeroSlider articles={slider} />

        {/* LO MÁS DESTACADO */}
        <TrendingStrip articles={slider.slice(0, 4)} />

        {/* ÚLTIMAS NOTICIAS — grid vogue-style 4 columnas */}
        {latest.length > 0 && (
          <section className="vogue-section bg-ivory">
            <div className="mx-auto max-w-[1400px] px-5 sm:px-8">
              <VogueSectionHeader title="Más historias" />
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-7 gap-y-10">
                {latest.map((a) => (
                  <VogueCard key={a.slug} article={a} />
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ESPECIAL CERTÁMENES — noticias reales, no categorías */}
        {pageants && pageants.articles.length > 0 && (
          <section className="vogue-section bg-ivory">
            <div className="mx-auto max-w-[1400px] px-5 sm:px-8">
              <VogueSectionHeader
                title="Especial Certámenes"
                href={{ to: "/$category", params: { category: "certamenes" } }}
                linkLabel="Ver toda la cobertura"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-7 gap-y-10">
                {pageants.articles.slice(0, 4).map((a) => (
                  <VogueCard key={a.slug} article={a} />
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Bloques Belleza / Moda / Estilo de Vida ocultos temporalmente */}
        {false && <TripleCategoryRow beauty={beauty} fashion={fashion} lifestyle={lifestyle} />}

        {/* POPULAR — lista numerada al estilo Vogue */}
        {popular.length > 0 && (
          <section className="vogue-section bg-ivory">
            <div className="mx-auto max-w-[1400px] px-5 sm:px-8">
              <VogueSectionHeader title="Lo Más Leído" />
              <ol className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-x-7 gap-y-10">
                {popular.map((a, i) => (
                  <li key={a.slug}>
                    <Link
                      to="/articulo/$slug"
                      params={{ slug: a.slug }}
                      className="vogue-card group block"
                    >
                      <div className="flex items-start gap-4">
                        <span className="font-display text-5xl leading-none text-ink/15 group-hover:text-gold-deep transition-colors w-10 shrink-0">
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="vogue-card-img mb-3" style={{ aspectRatio: "4 / 3" }}>
                            <img
                              src={getRenderableArticleImage(a)}
                              alt={a.cover_image_alt ?? a.title}
                              loading="lazy"
                              onError={(event) => recoverArticleImage(event.currentTarget, a)}
                            />
                          </div>
                          <h3 className="vogue-card-title text-[15px] leading-snug line-clamp-3">
                            {a.title}
                          </h3>
                          <div className="vogue-meta mt-2">{formatDate(a.published_at)}</div>
                        </div>
                      </div>
                    </Link>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        )}

        {/* INSTAGRAM STRIP */}
        <InstagramFeed />

        {/* NEWSLETTER */}
        <NewsletterPremium />
      </main>
      <SiteFooter />
    </div>
  );
}
