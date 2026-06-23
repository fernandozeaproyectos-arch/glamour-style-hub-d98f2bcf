import { Link } from "@tanstack/react-router";
import {
  getRenderableArticleImage,
  isArticleCoverUrlAllowed,
  recoverArticleImage,
} from "@/lib/article-images";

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
  variant?: "default" | "hero" | "compact" | "wide" | "list";
  priority?: boolean;
}

const categoryLabels: Record<string, string> = {
  moda: "Fashion", belleza: "Beauty", celebridades: "Celebridades",
  glamour: "Lifestyle", turismo: "Travel", certamenes: "Certámenes",
};

function formatDate(d: string) {
  return new Date(d).toLocaleDateString("es-ES", {
    day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
  });
}

function hasImage(url: string): boolean {
  return isArticleCoverUrlAllowed(url);
}

/** Typographic editorial placeholder when no source image is available.
 *  No generic stock / AI fallback — branded text-only surface. */
function NoImageSurface({
  catLabel, title, ratio,
}: { catLabel: string; title: string; ratio: string }) {
  return (
    <div
      className={`${ratio} w-full overflow-hidden bg-[linear-gradient(135deg,#f7f1e6_0%,#efe6d3_100%)] flex flex-col justify-between p-6 sm:p-8 border-b border-gold/30`}
      aria-label={title}
    >
      <span className="eyebrow !text-gold-deep">{catLabel}</span>
      <div className="font-display italic text-2xl sm:text-3xl leading-tight text-ink/70 line-clamp-4">
        {title}
      </div>
      <div className="flex items-center gap-3 text-[10px] uppercase tracking-[0.28em] text-ink/55">
        <span className="h-px w-8 bg-gold/60" />
        Glamour &amp; Estilo
      </div>
    </div>
  );
}

export function ArticleCard({ article, variant = "default", priority }: Props) {
  const catLabel = categoryLabels[article.category_slug] ?? article.category_slug;
  const imgOk = hasImage(article.cover_image_url) || true;
  const imgSrc = getRenderableArticleImage(article);

  if (variant === "hero") {
    return (
      <Link
        to="/articulo/$slug"
        params={{ slug: article.slug }}
        className="group relative block overflow-hidden bg-ink rounded-[20px] card-luxe"
      >
        <div className="aspect-[4/5] editorial-img overflow-hidden">
          {imgOk ? (
            <img
              src={imgSrc}
              alt={article.cover_image_alt ?? article.title}
              loading={priority ? "eager" : "lazy"}
              onError={(event) => recoverArticleImage(event.currentTarget, article)}
              className="img-zoom h-full w-full object-cover object-top"
              width={1200} height={1500}
            />
          ) : (
            <NoImageSurface catLabel={catLabel} title={article.title} ratio="h-full" />
          )}
          {imgOk && <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/40 to-transparent" />}
        </div>
        <div className={`absolute inset-x-0 bottom-0 p-7 sm:p-10 ${imgOk ? "text-white" : "text-ink"}`}>
          <span className={`eyebrow ${imgOk ? "!text-gold-bright" : "!text-gold-deep"}`}>{catLabel}</span>
          <h2 className={`mt-4 font-display font-medium text-3xl sm:text-4xl lg:text-5xl leading-[1.02] tracking-[-0.015em] max-w-3xl transition-colors duration-500 ${imgOk ? "group-hover:text-gold-bright" : "group-hover:text-gold-deep"}`}>
            {article.title}
          </h2>
          <p className={`mt-4 font-display italic text-lg max-w-2xl line-clamp-2 ${imgOk ? "text-white/85" : "text-ink/70"}`}>
            {article.excerpt}
          </p>
          <div className={`mt-5 text-[10px] uppercase tracking-[0.28em] flex items-center gap-3 ${imgOk ? "text-white/65" : "text-ink/55"}`}>
            <span className="h-px w-6 bg-gold/70" />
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
        className="group grid sm:grid-cols-2 gap-8 items-center card-luxe p-0 sm:p-0"
      >
        <div className="aspect-[4/3] editorial-img rounded-l-[20px] overflow-hidden">
          {imgOk ? (
            <img
              src={imgSrc}
              alt={article.cover_image_alt ?? article.title}
              loading="lazy"
              onError={(event) => recoverArticleImage(event.currentTarget, article)}
              className="img-zoom h-full w-full object-cover object-top"
              width={800} height={600}
            />
          ) : (
            <NoImageSurface catLabel={catLabel} title={article.title} ratio="h-full" />
          )}
        </div>
        <div className="p-6 sm:p-8">
          <span className="eyebrow">{catLabel}</span>
          <h3 className="mt-3 font-display font-medium text-3xl sm:text-4xl leading-[1.05] tracking-[-0.015em] text-ink group-hover:text-gold-deep transition-colors">
            {article.title}
          </h3>
          <p className="mt-4 font-display italic text-lg text-muted-foreground line-clamp-3">
            {article.excerpt}
          </p>
          <div className="mt-4 text-[10px] uppercase tracking-[0.28em] text-muted-foreground">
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
        className="group flex gap-5 items-start"
      >
        <div className="w-28 h-32 shrink-0 editorial-img rounded-[14px] overflow-hidden">
          {imgOk ? (
            <img
              src={imgSrc}
              alt={article.cover_image_alt ?? article.title}
              loading="lazy"
              onError={(event) => recoverArticleImage(event.currentTarget, article)}
              className="img-zoom h-full w-full object-cover object-top"
              width={240} height={280}
            />
          ) : (
            <div className="h-full w-full bg-[linear-gradient(135deg,#f7f1e6,#efe6d3)] flex items-center justify-center">
              <span className="font-display italic text-gold-deep text-2xl">G&amp;E</span>
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <span className="eyebrow eyebrow-bare text-[10px]">{catLabel}</span>
          <h4 className="mt-2 font-display font-medium text-lg leading-snug tracking-[-0.01em] text-ink group-hover:text-gold-deep line-clamp-3 transition-colors">
            {article.title}
          </h4>
          <div className="mt-2 text-[10px] uppercase tracking-[0.24em] text-muted-foreground">
            {formatDate(article.published_at)}
          </div>
        </div>
      </Link>
    );
  }

  if (variant === "list") {
    return (
      <Link
        to="/articulo/$slug"
        params={{ slug: article.slug }}
        className="group flex gap-4 items-start py-5 border-b border-border last:border-0"
      >
        <span className="font-display italic text-3xl text-gold/60 leading-none shrink-0 w-10">
          {"·"}
        </span>
        <div className="flex-1 min-w-0">
          <span className="eyebrow eyebrow-bare text-[10px]">{catLabel}</span>
          <h4 className="mt-1 font-display font-medium text-lg leading-snug tracking-[-0.01em] text-ink group-hover:text-gold-deep line-clamp-2 transition-colors">
            {article.title}
          </h4>
          <div className="mt-1 text-[10px] uppercase tracking-[0.24em] text-muted-foreground">
            {formatDate(article.published_at)} · {article.reading_minutes} min
          </div>
        </div>
      </Link>
    );
  }

  return (
    <Link
      to="/articulo/$slug"
      params={{ slug: article.slug }}
      className="group flex flex-col card-luxe"
    >
      <div className="aspect-[4/5] editorial-img overflow-hidden">
        {imgOk ? (
          <img
            src={imgSrc}
            alt={article.cover_image_alt ?? article.title}
            loading="lazy"
            onError={(event) => recoverArticleImage(event.currentTarget, article)}
            className="img-zoom h-full w-full object-cover object-top"
            width={800} height={1000}
          />
        ) : (
          <NoImageSurface catLabel={catLabel} title={article.title} ratio="h-full" />
        )}
      </div>
      <div className="p-6">
        <span className="eyebrow">{catLabel}</span>
        <h3 className="mt-3 font-display font-medium text-2xl leading-[1.1] tracking-[-0.012em] text-ink group-hover:text-gold-deep transition-colors line-clamp-3">
          {article.title}
        </h3>
        <p className="mt-3 font-display italic text-base text-muted-foreground line-clamp-2">
          {article.excerpt}
        </p>
        <div className="mt-4 text-[10px] uppercase tracking-[0.28em] text-muted-foreground">
          {formatDate(article.published_at)} · {article.reading_minutes} min
        </div>
      </div>
    </Link>
  );
}
