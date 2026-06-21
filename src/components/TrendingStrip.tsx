import type { ArticleCardData } from "./ArticleCard";
import { VogueCard, VogueSectionHeader } from "./VogueSection";

export function TrendingStrip({ articles }: { articles: ArticleCardData[] }) {
  if (!articles.length) return null;
  const items = articles.slice(0, 4);

  return (
    <section className="vogue-section bg-ivory">
      <div className="mx-auto max-w-[1400px] px-5 sm:px-8">
        <VogueSectionHeader title="Lo Más Destacado" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-10">
          {items.map((a) => (
            <VogueCard key={a.slug} article={a} size="sm" />
          ))}
        </div>
      </div>
    </section>
  );
}
