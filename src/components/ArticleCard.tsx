import { Link } from "@tanstack/react-router";

export interface ArticleCardData {
  slug: string;
  title: string;
  excerpt: string;
  cover_image_url: string;
  cover_image_alt: string | null;
  category_slug: string;
  published_at: string;
  reading_minutes: number;
  author: string;
}

interface Props {
  article: ArticleCardData;
  variant?: "default" | "hero" | "compact" | "wide";
  priority?: boolean;
}

const categoryLabels: Record<string, string> = {
  moda: "Moda", belleza: "Belleza", celebridades: "Celebridades",
  glamour: "Glamour", turismo: "Turismo",
};

function formatDate(d: string) {
  return new Date(d).toLocaleDateString("es-ES", {
    day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
  });
}

export function ArticleCard({ article, variant = "default", priority }: Props) {
  const catLabel = categoryLabels[article.category_slug] ?? article.category_slug;

  if (variant === "hero") {
    return (
      <Link
        to="/articulo/$slug"
        params={{ slug: article.slug }}
        className="group relative block overflow-hidden bg-ink"
      >
        <div className="aspect-[16/10] sm:aspect-[16/9] overflow-hidden">
          <img
            src={article.cover_image_url}
            alt={article.cover_image_alt ?? article.title}
            loading={priority ? "eager" : "lazy"}
            className="h-full w-full object-cover transition-transform duration-[1.2s] group-hover:scale-105"
            width={1920} height={1080}
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-6 sm:p-10 text-white">
          <span className="eyebrow !text-gold">{catLabel}</span>
          <h2 className="mt-3 font-display text-3xl sm:text-5xl lg:text-6xl leading-[1.05] max-w-3xl group-hover:text-gold transition-colors">
            {article.title}
          </h2>
          <p className="mt-4 font-serif-editorial text-lg max-w-2xl text-white/85 line-clamp-2">
            {article.excerpt}
          </p>
          <div className="mt-4 text-xs uppercase tracking-widest text-white/60">
            {article.author} · {formatDate(article.published_at)} · {article.reading_minutes} min
          </div>
        </div>
      </Link>
    );
  }

  if (variant === "wide") {
    return (
      <Link
        to="/articulo/$slug"
        params={{ slug: article.slug }}
        className="group grid sm:grid-cols-2 gap-6 items-center"
      >
        <div className="aspect-[4/3] overflow-hidden bg-muted">
          <img
            src={article.cover_image_url}
            alt={article.cover_image_alt ?? article.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
            width={800} height={600}
          />
        </div>
        <div>
          <span className="eyebrow">{catLabel}</span>
          <h3 className="mt-2 font-display text-2xl sm:text-3xl leading-tight text-gold-deep group-hover:text-gold transition-colors">
            {article.title}
          </h3>
          <p className="mt-3 font-serif-editorial text-lg text-muted-foreground line-clamp-3">
            {article.excerpt}
          </p>
          <div className="mt-3 text-xs uppercase tracking-widest text-muted-foreground">
            {formatDate(article.published_at)} · {article.reading_minutes} min lectura
          </div>
        </div>
      </Link>
    );
  }

  if (variant === "compact") {
    return (
      <Link
        to="/articulo/$slug"
        params={{ slug: article.slug }}
        className="group flex gap-4 items-start"
      >
        <div className="w-24 h-24 shrink-0 overflow-hidden bg-muted">
          <img
            src={article.cover_image_url}
            alt={article.cover_image_alt ?? article.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            width={200} height={200}
          />
        </div>
        <div className="flex-1 min-w-0">
          <span className="eyebrow text-[10px]">{catLabel}</span>
          <h4 className="mt-1 font-display text-base leading-snug text-gold-deep group-hover:text-gold line-clamp-3">
            {article.title}
          </h4>
        </div>
      </Link>
    );
  }

  return (
    <Link
      to="/articulo/$slug"
      params={{ slug: article.slug }}
      className="group flex flex-col"
    >
      <div className="aspect-[4/5] overflow-hidden bg-muted">
        <img
          src={article.cover_image_url}
          alt={article.cover_image_alt ?? article.title}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
          width={800} height={1000}
        />
      </div>
      <div className="pt-4">
        <span className="eyebrow">{catLabel}</span>
        <h3 className="mt-2 font-display text-xl sm:text-2xl leading-tight text-gold-deep group-hover:text-gold transition-colors line-clamp-3">
          {article.title}
        </h3>
        <p className="mt-2 font-serif-editorial text-base text-muted-foreground line-clamp-2">
          {article.excerpt}
        </p>
        <div className="mt-3 text-[11px] uppercase tracking-widest text-muted-foreground">
          {formatDate(article.published_at)} · {article.reading_minutes} min
        </div>
      </div>
    </Link>
  );
}
