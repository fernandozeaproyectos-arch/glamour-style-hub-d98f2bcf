import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import type { ArticleCardData } from "./ArticleCard";

interface CategoryMeta {
  slug: string;
  name: string;
  description: string | null;
}

interface SectionData {
  category: CategoryMeta;
  articles: ArticleCardData[];
}

interface Props {
  title: string;
  section?: SectionData;
}

function CategoryColumn({ title, section }: Props) {
  if (!section || !section.articles.length) return null;
  const articles = section.articles.slice(0, 3);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <h3 className="font-display text-xl sm:text-2xl uppercase tracking-[0.04em] text-ink">{title}</h3>
          <div className="h-px w-10 bg-gold/70" />
        </div>
        <Link
          to="/$category"
          params={{ category: section.category.slug }}
          className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.26em] font-semibold text-gold-deep hover:text-ink transition-colors"
        >
          Ver más <ArrowRight size={12} />
        </Link>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {articles.map((a) => (
          <Link
            key={a.slug}
            to="/articulo/$slug"
            params={{ slug: a.slug }}
            className="group block"
          >
            <div className="aspect-[3/4] overflow-hidden rounded-[14px] bg-ink">
              <img
                src={a.cover_image_url}
                alt={a.cover_image_alt ?? a.title}
                loading="lazy"
                className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-700"
              />
            </div>
            <div className="mt-3">
              <span className="text-[9px] font-semibold uppercase tracking-[0.24em] text-gold-deep">
                {a.category_slug}
              </span>
              <h4 className="mt-1.5 font-display text-[13px] leading-snug text-ink group-hover:text-gold-deep transition-colors line-clamp-3">
                {a.title}
              </h4>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

interface TripleProps {
  beauty?: SectionData;
  fashion?: SectionData;
  lifestyle?: SectionData;
}

export function TripleCategoryRow({ beauty, fashion, lifestyle }: TripleProps) {
  return (
    <section className="bg-ivory py-16 sm:py-20 border-t border-border">
      <div className="mx-auto max-w-[1400px] px-5 sm:px-8">
        <div className="grid lg:grid-cols-3 gap-10 lg:gap-12">
          <CategoryColumn title="Beauty" section={beauty} />
          <CategoryColumn title="Fashion" section={fashion} />
          <CategoryColumn title="Lifestyle" section={lifestyle} />
        </div>
      </div>
    </section>
  );
}
