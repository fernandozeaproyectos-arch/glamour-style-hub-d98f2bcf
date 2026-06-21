import { Link } from "@tanstack/react-router";
import type { ArticleCardData } from "./ArticleCard";
import { VogueCard, VogueSectionHeader } from "./VogueSection";

interface CategoryMeta {
  slug: string;
  name: string;
  description: string | null;
}

interface SectionData {
  category: CategoryMeta;
  articles: ArticleCardData[];
}

interface TripleProps {
  beauty?: SectionData;
  fashion?: SectionData;
  lifestyle?: SectionData;
}

function CategoryBlock({ title, section }: { title: string; section?: SectionData }) {
  if (!section || !section.articles.length) return null;
  const [hero, ...rest] = section.articles.slice(0, 4);

  return (
    <section className="vogue-section bg-ivory">
      <div className="mx-auto max-w-[1400px] px-5 sm:px-8">
        <VogueSectionHeader
          title={title}
          href={{ to: "/$category", params: { category: section.category.slug } }}
          linkLabel="Ver toda la sección"
        />
        <div className="grid lg:grid-cols-12 gap-8 lg:gap-10">
          {/* Pieza editorial principal */}
          <div className="lg:col-span-7">
            <Link
              to="/articulo/$slug"
              params={{ slug: hero.slug }}
              className="vogue-card group block"
            >
              <div
                className="vogue-card-img"
                style={{ aspectRatio: "3 / 2" }}
              >
                {hero.cover_image_url && /^https?:\/\//i.test(hero.cover_image_url) ? (
                  <img
                    src={hero.cover_image_url}
                    alt={hero.cover_image_alt ?? hero.title}
                    loading="lazy"
                  />
                ) : (
                  <div className="h-full w-full bg-[linear-gradient(135deg,#f7f1e6,#efe6d3)] flex items-center justify-center p-8">
                    <span className="font-display italic text-ink/60 text-xl text-center line-clamp-4">{hero.title}</span>
                  </div>
                )}
              </div>
              <div className="pt-6">
                <span className="vogue-eyebrow">{title}</span>
                <h3 className="vogue-card-title mt-3 text-3xl sm:text-4xl lg:text-[42px] leading-[1.08]">
                  {hero.title}
                </h3>
                {hero.excerpt && (
                  <p className="mt-4 font-display italic text-lg leading-snug text-muted-foreground line-clamp-2 max-w-2xl">
                    {hero.excerpt}
                  </p>
                )}
                <div className="vogue-meta mt-5">
                  <span>POR {hero.author.toUpperCase()}</span>
                </div>
              </div>
            </Link>
          </div>

          {/* Lista vertical */}
          <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-8 lg:gap-7">
            {rest.map((a) => (
              <VogueCard key={a.slug} article={a} size="sm" showAuthor />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function TripleCategoryRow({ beauty, fashion, lifestyle }: TripleProps) {
  return (
    <>
      <CategoryBlock title="Belleza" section={beauty} />
      <CategoryBlock title="Moda" section={fashion} />
      <CategoryBlock title="Estilo de Vida" section={lifestyle} />
    </>
  );
}
