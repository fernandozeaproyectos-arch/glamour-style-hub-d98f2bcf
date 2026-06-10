import { useEffect, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import Autoplay from "embla-carousel-autoplay";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ArticleCardData } from "./ArticleCard";

const categoryLabels: Record<string, string> = {
  moda: "Moda", belleza: "Belleza", celebridades: "Celebridades",
  glamour: "Glamour", turismo: "Turismo",
};

interface Props {
  articles: ArticleCardData[];
}

export function HeroSlider({ articles }: Props) {
  const [emblaRef, emblaApi] = useEmblaCarousel(
    { loop: true, align: "start" },
    [Autoplay({ delay: 6000, stopOnInteraction: false, stopOnMouseEnter: true })]
  );
  const [selected, setSelected] = useState(0);
  const [snaps, setSnaps] = useState<number[]>([]);

  useEffect(() => {
    if (!emblaApi) return;
    setSnaps(emblaApi.scrollSnapList());
    const onSelect = () => setSelected(emblaApi.selectedScrollSnap());
    onSelect();
    emblaApi.on("select", onSelect);
    return () => { emblaApi.off("select", onSelect); };
  }, [emblaApi]);

  if (!articles.length) return null;

  return (
    <section className="relative bg-ink">
      <div className="overflow-hidden" ref={emblaRef}>
        <div className="flex">
          {articles.map((article, i) => {
            const catLabel = categoryLabels[article.category_slug] ?? article.category_slug;
            return (
              <div key={article.slug} className="relative flex-[0_0_100%] min-w-0">
                <Link
                  to="/articulo/$slug"
                  params={{ slug: article.slug }}
                  className="group block relative"
                >
                  <div className="relative aspect-[3/4] sm:aspect-[16/9] lg:aspect-[21/9] overflow-hidden bg-ink">
                    <img
                      src={article.cover_image_url}
                      alt={article.cover_image_alt ?? article.title}
                      loading={i === 0 ? "eager" : "lazy"}
                      className="h-full w-full object-cover transition-transform duration-[1.2s] group-hover:scale-105"
                      width={1920} height={1080}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black via-black/80 to-black/40" />
                  </div>
                  <div className="absolute inset-x-0 bottom-0">
                    <div className="mx-auto max-w-7xl px-4 sm:px-6 pb-10 sm:pb-16 lg:pb-24 text-white">
                      <span className="eyebrow !text-gold">{catLabel}</span>
                      <h2 className="mt-3 font-display text-3xl sm:text-5xl lg:text-6xl leading-[1.05] max-w-3xl text-gold transition-opacity group-hover:opacity-90">
                        {article.title}
                      </h2>
                      <p className="mt-4 font-serif-editorial text-base sm:text-lg max-w-2xl text-white/85 line-clamp-2">
                        {article.excerpt}
                      </p>
                    </div>
                  </div>
                </Link>
              </div>
            );
          })}
        </div>
      </div>

      {/* Controls */}
      <button
        type="button"
        aria-label="Anterior"
        onClick={() => emblaApi?.scrollPrev()}
        className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 z-10 size-12 items-center justify-center border border-white/30 bg-black/30 backdrop-blur text-white hover:bg-gold hover:text-ink hover:border-gold transition-colors"
      >
        <ChevronLeft size={22} />
      </button>
      <button
        type="button"
        aria-label="Siguiente"
        onClick={() => emblaApi?.scrollNext()}
        className="hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 z-10 size-12 items-center justify-center border border-white/30 bg-black/30 backdrop-blur text-white hover:bg-gold hover:text-ink hover:border-gold transition-colors"
      >
        <ChevronRight size={22} />
      </button>

      {/* Dots */}
      <div className="absolute left-1/2 -translate-x-1/2 bottom-4 z-10 flex gap-2">
        {snaps.map((_, i) => (
          <button
            key={i}
            type="button"
            aria-label={`Ir a la noticia ${i + 1}`}
            onClick={() => emblaApi?.scrollTo(i)}
            className={`h-1.5 transition-all ${i === selected ? "w-8 bg-gold" : "w-4 bg-white/40 hover:bg-white/70"}`}
          />
        ))}
      </div>
    </section>
  );
}
