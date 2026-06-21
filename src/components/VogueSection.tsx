import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import type { ArticleCardData } from "./ArticleCard";

const categoryLabels: Record<string, string> = {
  moda: "Moda",
  belleza: "Belleza",
  celebridades: "Celebridades",
  glamour: "Estilo",
  turismo: "Estilo de Vida",
  certamenes: "Certámenes",
};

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

interface SectionHeaderProps {
  title: string;
  href?: { to: "/$category"; params: { category: string } };
  linkLabel?: string;
}

export function VogueSectionHeader({ title, href, linkLabel = "Ver todo" }: SectionHeaderProps) {
  return (
    <>
      <div className="vogue-rule" />
      <div className="flex items-end justify-between gap-6 mb-8 sm:mb-10">
        <h2 className="vogue-section-title">{title}</h2>
        {href && (
          <Link to={href.to} params={href.params} className="vogue-section-link shrink-0">
            {linkLabel}
          </Link>
        )}
      </div>
    </>
  );
}

interface VogueCardProps {
  article: ArticleCardData;
  size?: "sm" | "md" | "lg";
  showExcerpt?: boolean;
  showAuthor?: boolean;
}

export function VogueCard({
  article,
  size = "md",
  showExcerpt = false,
  showAuthor = true,
}: VogueCardProps) {
  const catLabel = categoryLabels[article.category_slug] ?? article.category_slug;
  const titleSize =
    size === "lg"
      ? "text-2xl sm:text-[26px]"
      : size === "sm"
      ? "text-base sm:text-[17px]"
      : "text-xl sm:text-[21px]";

  return (
    <Link
      to="/articulo/$slug"
      params={{ slug: article.slug }}
      className="vogue-card group"
    >
      <div className="vogue-card-img">
        {article.cover_image_url && /^https?:\/\//i.test(article.cover_image_url) ? (
          <img
            src={article.cover_image_url}
            alt={article.cover_image_alt ?? article.title}
            loading="lazy"
          />
        ) : (
          <div className="h-full w-full bg-[linear-gradient(135deg,#f7f1e6,#efe6d3)] flex items-center justify-center p-6">
            <span className="font-display italic text-ink/55 text-center text-lg line-clamp-4">{article.title}</span>
          </div>
        )}
      </div>
      <div className="pt-5">
        <span className="vogue-eyebrow">{catLabel}</span>
        <h3 className={`vogue-card-title mt-3 ${titleSize}`}>{article.title}</h3>
        {showExcerpt && article.excerpt && (
          <p className="mt-3 font-display italic text-[15px] leading-snug text-muted-foreground line-clamp-2">
            {article.excerpt}
          </p>
        )}
        {showAuthor && (
          <div className="vogue-meta mt-4">
            <span>POR {article.author.toUpperCase()}</span>
            <span className="mx-2 opacity-60">·</span>
            <span>{formatDate(article.published_at)}</span>
          </div>
        )}
      </div>
    </Link>
  );
}

interface VogueSectionProps {
  title: string;
  href?: { to: "/$category"; params: { category: string } };
  linkLabel?: string;
  children: ReactNode;
  className?: string;
}

export function VogueSection({
  title,
  href,
  linkLabel,
  children,
  className = "",
}: VogueSectionProps) {
  return (
    <section className={`vogue-section bg-ivory ${className}`}>
      <div className="mx-auto max-w-[1400px] px-5 sm:px-8">
        <VogueSectionHeader title={title} href={href} linkLabel={linkLabel} />
        {children}
      </div>
    </section>
  );
}
