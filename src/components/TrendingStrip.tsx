import { Link } from "@tanstack/react-router";
import { Flame } from "lucide-react";
import type { ArticleCardData } from "./ArticleCard";

export function TrendingStrip({ articles }: { articles: ArticleCardData[] }) {
  if (!articles.length) return null;
  const items = [...articles, ...articles]; // duplicate for seamless loop
  return (
    <div className="bg-ink text-white border-y border-white/10 overflow-hidden">
      <div className="mx-auto max-w-[120rem] flex items-center">
        <div className="shrink-0 flex items-center gap-2 px-5 py-3 bg-gold text-ink font-semibold uppercase tracking-[0.28em] text-[11px]">
          <Flame size={14} /> Trending
        </div>
        <div className="relative flex-1 overflow-hidden">
          <div className="marquee-track whitespace-nowrap py-3">
            {items.map((a, i) => (
              <Link
                key={`${a.slug}-${i}`}
                to="/articulo/$slug"
                params={{ slug: a.slug }}
                className="inline-flex items-center gap-3 text-sm hover:text-gold transition-colors"
              >
                <span className="h-1 w-1 rounded-full bg-gold" />
                <span className="font-display italic text-gold-bright text-xs uppercase tracking-[0.22em]">
                  {a.category_slug}
                </span>
                <span className="font-medium">{a.title}</span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
