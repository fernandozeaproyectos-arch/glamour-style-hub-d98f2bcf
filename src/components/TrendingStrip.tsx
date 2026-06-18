import { Link } from "@tanstack/react-router";
import type { ArticleCardData } from "./ArticleCard";

const categoryLabels: Record<string, string> = {
  moda: "Fashion", belleza: "Beauty", celebridades: "Miss Universe",
  glamour: "Lifestyle", turismo: "Travel",
};

function formatDate(d: string) {
  return new Date(d).toLocaleDateString("es-ES", {
    day: "2-digit", month: "short", year: "numeric", timeZone: "UTC",
  }).replace(/\./g, "").toUpperCase();
}

export function TrendingStrip({ articles }: { articles: ArticleCardData[] }) {
  if (!articles.length) return null;
  const items = articles.slice(0, 4);

  return (
    <section className="bg-ivory py-16 sm:py-20">
      <div className="mx-auto max-w-[1400px] px-5 sm:px-8">
        <div className="grid lg:grid-cols-[180px_1fr] gap-10 items-start">
          <div className="pt-2">
            <h2 className="font-display text-3xl sm:text-4xl leading-[1] tracking-[-0.01em] text-ink">
              Trending<br/>Now
            </h2>
            <div className="mt-5 h-px w-16 bg-gold" />
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
            {items.map((a) => (
              <Link
                key={a.slug}
                to="/articulo/$slug"
                params={{ slug: a.slug }}
                className="group relative block aspect-[3/4] overflow-hidden rounded-[18px] bg-ink"
              >
                <img
                  src={a.cover_image_url}
                  alt={a.cover_image_alt ?? a.title}
                  loading="lazy"
                  className="absolute inset-0 h-full w-full object-cover opacity-85 group-hover:scale-105 group-hover:opacity-100 transition-all duration-700"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/10" />
                <div className="absolute inset-0 p-5 flex flex-col justify-end text-white">
                  <span className="text-[9.5px] font-semibold uppercase tracking-[0.26em]" style={{ color: 'var(--gold-bright)' }}>
                    {categoryLabels[a.category_slug] ?? a.category_slug}
                  </span>
                  <h3 className="mt-2 font-display text-[15px] sm:text-base leading-[1.18] tracking-[-0.005em] line-clamp-3 group-hover:text-gold-bright transition-colors">
                    {a.title}
                  </h3>
                  <div className="mt-3 text-[9px] tracking-[0.24em] text-white/70">
                    {formatDate(a.published_at)}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
