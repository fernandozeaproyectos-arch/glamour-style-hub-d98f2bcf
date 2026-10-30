import { Link } from '@tanstack/react-router';
import type { Article } from '@/lib/v2/types';
import { categoryColor } from '@/lib/v2/format';

export function CategoryBadge({ name, color }: { name: string; color?: string | null }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 text-[10px] tracking-[0.24em] uppercase font-bold"
      style={{ color: color ?? '#d4af37' }}
    >
      <span className="inline-block w-1.5 h-1.5 rotate-45" style={{ background: color ?? '#d4af37' }} />
      {name}
    </span>
  );
}

export default function NewsCard({ article, categoryName, categoryColor: color }: {
  article: Article;
  categoryName: string;
  categoryColor?: string | null;
}) {
  return (
    <Link to="/noticias/$slug" params={{ slug: article.slug }} className="card group p-0 overflow-hidden flex flex-col h-full transition-all duration-500 hover:-translate-y-1.5 hover:border-line-gold hover:shadow-[0_18px_40px_-16px_rgba(212,175,55,0.28)]">
      <div className="relative aspect-[16/9] overflow-hidden bg-[linear-gradient(140deg,#161208,#241a06_55%,#0b0a08)]">
        {article.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={article.image_url}
            alt={article.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="cover-img transition-transform duration-[900ms] ease-out group-hover:scale-[1.08]"
          />
        ) : (
          <div className="w-full h-full grid place-items-center text-[64px] text-gold/25 serif transition-transform duration-[900ms] group-hover:scale-110">◆</div>
        )}
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,transparent_55%,rgba(11,10,8,0.55))]" />
      </div>
      <div className="p-5 flex flex-col gap-2.5 flex-1">
        <CategoryBadge name={categoryName} color={color} />
        <h3 className="serif text-[20px] font-semibold leading-[1.18] group-hover:text-gold-hi transition-colors duration-300">{article.title}</h3>
        {article.lead && <p className="text-[13px] text-muted leading-relaxed line-clamp-2">{article.lead}</p>}
        <time className="mt-auto pt-3 text-[10px] text-faint tracking-[0.18em] uppercase">
          {article.published_at ? new Date(article.published_at).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' }) : ''}
        </time>
      </div>
    </Link>
  );
}

export { categoryColor };
