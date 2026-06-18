import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { getHomeArticles } from "@/lib/articles.functions";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { type ArticleCardData } from "@/components/ArticleCard";
import { HeroSlider } from "@/components/HeroSlider";
import { InstagramFeed } from "@/components/InstagramFeed";
import { TrendingStrip } from "@/components/TrendingStrip";
import { PageantsSection } from "@/components/PageantsSection";
import { NewsletterPremium } from "@/components/NewsletterPremium";
import { TripleCategoryRow } from "@/components/TripleCategoryRow";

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
      { title: "Glamour & Estilo · Revista digital premium de Moda, Belleza y Celebridades" },
      { name: "description", content: "Moda, belleza, celebridades, lifestyle y certámenes internacionales. La revista digital de referencia en español." },
      { property: "og:title", content: "Glamour & Estilo" },
      { property: "og:description", content: "Las historias que definen el estilo, cada día." },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(homeQuery),
  component: HomePage,
});

function getSection(sections: CategorySection[], slug: string) {
  return sections.find((s) => s.category.slug === slug);
}

function formatDate(d: string) {
  return new Date(d).toLocaleDateString("es-ES", {
    day: "2-digit", month: "long", year: "numeric", timeZone: "UTC",
  }).toUpperCase();
}

function HomePage() {
  const { data } = useSuspenseQuery(homeQuery);
  const slider = data.slider as ArticleCardData[];
  const sections = data.sections as CategorySection[];

  const allArticles = sections.flatMap((s) => s.articles);
  const latest = [...allArticles]
    .sort((a, b) => +new Date(b.published_at) - +new Date(a.published_at))
    .slice(0, 3);
  const popular = [...allArticles].slice(0, 5);

  const beauty = getSection(sections, "belleza");
  const fashion = getSection(sections, "moda");
  const lifestyle = getSection(sections, "glamour") ?? getSection(sections, "turismo");
  const celebSection = getSection(sections, "celebridades");

  // Editorial central
  const editorialMain = celebSection?.articles[0] ?? fashion?.articles[0] ?? slider[0];
  const sideTop = (celebSection?.articles[1] ?? fashion?.articles[1] ?? slider[1]);
  const sideBottom = (beauty?.articles[0] ?? slider[2]);

  return (
    <div className="min-h-screen flex flex-col bg-ivory">
      <SiteHeader transparentOnTop />
      <main className="flex-1">
        {/* HERO FULLSCREEN */}
        <HeroSlider articles={slider} />

        {/* TRENDING NOW */}
        <TrendingStrip articles={slider.slice(0, 4)} />

        {/* EDITORIAL ASIMÉTRICO 3 columnas */}
        {editorialMain && (
          <section className="bg-ivory pb-16 sm:pb-20">
            <div className="mx-auto max-w-[1400px] px-5 sm:px-8">
              <div className="grid lg:grid-cols-12 gap-5">
                {/* Imagen grande izquierda */}
                <Link
                  to="/articulo/$slug"
                  params={{ slug: editorialMain.slug }}
                  className="lg:col-span-5 group block relative overflow-hidden rounded-[18px] aspect-[4/5] bg-ink"
                >
                  <img
                    src={editorialMain.cover_image_url}
                    alt={editorialMain.cover_image_alt ?? editorialMain.title}
                    className="absolute inset-0 h-full w-full object-cover group-hover:scale-105 transition-transform duration-700"
                  />
                </Link>

                {/* Texto central */}
                <div className="lg:col-span-4 flex flex-col justify-center px-2 lg:px-6 py-8 lg:py-0">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.28em] text-gold-deep">
                    Editorial
                  </span>
                  <h2 className="mt-5 font-display text-3xl sm:text-4xl lg:text-5xl leading-[1.05] tracking-[-0.01em] text-ink">
                    LA ELEGANCIA<br/>NUNCA PASA<br/>DE MODA
                  </h2>
                  <p className="mt-6 text-sm leading-relaxed text-muted-foreground max-w-sm">
                    La moda es una forma de expresión que evoluciona constantemente,
                    pero la elegancia permanece como un lenguaje universal.
                  </p>
                  <Link
                    to="/articulo/$slug"
                    params={{ slug: editorialMain.slug }}
                    className="mt-7 inline-flex items-center gap-2 text-[10.5px] uppercase tracking-[0.26em] font-semibold text-ink hover:text-gold-deep transition-colors w-fit"
                  >
                    Leer historia <ArrowRight size={13} />
                  </Link>
                </div>

                {/* Columna derecha 2 cards apiladas */}
                <div className="lg:col-span-3 flex flex-col gap-5">
                  {[sideTop, sideBottom].filter(Boolean).map((a, i) => (
                    <Link
                      key={a!.slug + i}
                      to="/articulo/$slug"
                      params={{ slug: a!.slug }}
                      className="group relative block flex-1 overflow-hidden rounded-[18px] bg-ink aspect-[4/3]"
                    >
                      <img
                        src={a!.cover_image_url}
                        alt={a!.cover_image_alt ?? a!.title}
                        className="absolute inset-0 h-full w-full object-cover opacity-85 group-hover:scale-105 group-hover:opacity-100 transition-all duration-700"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
                      <div className="absolute inset-x-0 bottom-0 p-5 text-white">
                        <span className="text-[9px] font-semibold uppercase tracking-[0.26em]" style={{ color: 'var(--gold-bright)' }}>
                          {i === 0 ? "Alta Costura" : "Beauty"}
                        </span>
                        <h3 className="mt-2 font-display text-lg leading-tight line-clamp-2 group-hover:text-gold-bright transition-colors">
                          {a!.title}
                        </h3>
                        <div className="mt-3 inline-flex items-center gap-1.5 text-[9px] uppercase tracking-[0.26em]" style={{ color: 'var(--gold-bright)' }}>
                          Leer más <ArrowRight size={11} />
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ÚLTIMAS NOTICIAS + POPULAR */}
        <section className="bg-ivory pb-16 sm:pb-20">
          <div className="mx-auto max-w-[1400px] px-5 sm:px-8">
            <div className="grid lg:grid-cols-[1.4fr_1fr] gap-5">
              {/* Últimas noticias */}
              <div className="rounded-[18px] bg-white border border-border p-6 sm:p-8 shadow-[var(--shadow-soft)]">
                <div className="flex items-center gap-4 mb-7">
                  <h2 className="font-display text-xl sm:text-2xl uppercase tracking-[0.04em] text-ink">
                    Últimas Noticias
                  </h2>
                  <div className="h-px flex-1 max-w-[80px] bg-gold/70" />
                </div>
                <div className="space-y-5">
                  {latest.map((a) => (
                    <Link
                      key={a.slug}
                      to="/articulo/$slug"
                      params={{ slug: a.slug }}
                      className="group flex gap-5 items-start pb-5 border-b border-border last:border-0 last:pb-0"
                    >
                      <div className="w-28 h-24 sm:w-36 sm:h-28 shrink-0 overflow-hidden rounded-[10px] bg-ink">
                        <img
                          src={a.cover_image_url}
                          alt={a.cover_image_alt ?? a.title}
                          loading="lazy"
                          className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-700"
                        />
                      </div>
                      <div className="flex-1 min-w-0 pt-1">
                        <span className="text-[10px] font-semibold uppercase tracking-[0.26em] text-gold-deep">
                          {a.category_slug}
                        </span>
                        <h3 className="mt-1.5 font-display text-base sm:text-lg leading-snug text-ink group-hover:text-gold-deep transition-colors line-clamp-2">
                          {a.title}
                        </h3>
                        <div className="mt-2 text-[10px] uppercase tracking-[0.22em] text-muted-foreground">
                          {formatDate(a.published_at)}
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>

              {/* Popular */}
              <div className="rounded-[18px] bg-cream border border-border p-6 sm:p-8">
                <div className="flex items-center gap-4 mb-7">
                  <h2 className="font-display text-xl sm:text-2xl uppercase tracking-[0.04em] text-ink">
                    Popular
                  </h2>
                  <div className="h-px flex-1 max-w-[80px] bg-gold/70" />
                </div>
                <ol className="space-y-4">
                  {popular.map((a, i) => (
                    <li key={a.slug}>
                      <Link
                        to="/articulo/$slug"
                        params={{ slug: a.slug }}
                        className="group flex gap-4 items-center"
                      >
                        <span className="font-display text-3xl sm:text-4xl text-gold-deep/80 leading-none w-7 shrink-0 text-center">
                          {i + 1}
                        </span>
                        <div className="w-16 h-12 shrink-0 overflow-hidden rounded-[8px] bg-ink">
                          <img
                            src={a.cover_image_url}
                            alt=""
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <h3 className="flex-1 font-display text-[13px] sm:text-sm leading-tight text-ink group-hover:text-gold-deep transition-colors line-clamp-2">
                          {a.title}
                        </h3>
                      </Link>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        </section>

        {/* ESPECIAL CERTÁMENES */}
        <PageantsSection />

        {/* TRIPLE: BEAUTY / FASHION / LIFESTYLE */}
        <TripleCategoryRow beauty={beauty} fashion={fashion} lifestyle={lifestyle} />

        {/* INSTAGRAM STRIP */}
        <InstagramFeed />

        {/* NEWSLETTER */}
        <NewsletterPremium />
      </main>
      <SiteFooter />
    </div>
  );
}
