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
    <section className="relative bg-ink overflow-hidden">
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
                  <div className="relative aspect-[3/4] sm:aspect-[16/9] lg:aspect-[21/9] editorial-img">
                    <img
                      src={article.cover_image_url}
                      alt={article.cover_image_alt ?? article.title}
                      loading={i === 0 ? "eager" : "lazy"}
                      className={`h-full w-full object-cover ${i === selected ? "ken-burns" : ""}`}
                      width={1920} height={1080}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black via-black/75 to-black/20" />
                    <div className="absolute inset-0 bg-gradient-to-r from-black/60 via-transparent to-transparent" />
                    <div className="pointer-events-none absolute inset-4 sm:inset-8 border border-gold/25" />
                  </div>
                  <div className="absolute inset-x-0 bottom-0">
                    <div className="mx-auto max-w-7xl px-6 sm:px-10 pb-12 sm:pb-20 lg:pb-28 text-white">
                      <div className={`max-w-3xl ${i === selected ? "reveal-up" : ""}`}>
                        <span className="eyebrow !text-gold-bright">{catLabel}</span>
                        <h2 className="mt-5 font-display font-medium text-4xl sm:text-6xl lg:text-7xl leading-[0.98] tracking-[-0.02em] text-white group-hover:text-gold-bright transition-colors duration-700">
                          {article.title}
                        </h2>
                        <p className="mt-6 font-serif-editorial text-lg sm:text-xl max-w-2xl text-white/85 line-clamp-2 italic">
                          {article.excerpt}
                        </p>
                        <div className="mt-8 inline-flex items-center gap-3 text-[11px] uppercase tracking-[0.28em] text-gold-bright">
                          <span className="h-px w-10 bg-gold-bright/70" />
                          Leer historia
                        </div>
                      </div>
                    </div>
                  </div>
                </Link>
              </div>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        aria-label="Anterior"
        onClick={() => emblaApi?.scrollPrev()}
        className="hidden sm:flex absolute left-6 top-1/2 -translate-y-1/2 z-10 size-12 items-center justify-center border border-gold/40 bg-black/30 backdrop-blur text-gold hover:bg-gold hover:text-ink hover:border-gold transition-all duration-300"
      >
        <ChevronLeft size={20} />
      </button>
      <button
        type="button"
        aria-label="Siguiente"
        onClick={() => emblaApi?.scrollNext()}
        className="hidden sm:flex absolute right-6 top-1/2 -translate-y-1/2 z-10 size-12 items-center justify-center border border-gold/40 bg-black/30 backdrop-blur text-gold hover:bg-gold hover:text-ink hover:border-gold transition-all duration-300"
      >
        <ChevronRight size={20} />
      </button>

      <div className="absolute right-6 sm:right-10 bottom-6 z-10 flex items-center gap-4 text-white/80 font-mono text-xs tracking-widest">
        <span className="text-gold-bright">{String(selected + 1).padStart(2, "0")}</span>
        <span className="h-px w-12 bg-white/30" />
        <span>{String(snaps.length).padStart(2, "0")}</span>
      </div>
      <div className="absolute left-6 sm:left-10 bottom-6 z-10 flex gap-1.5">
        {snaps.map((_, i) => (
          <button
            key={i}
            type="button"
            aria-label={`Ir a la noticia ${i + 1}`}
            onClick={() => emblaApi?.scrollTo(i)}
            className={`h-px transition-all duration-500 ${i === selected ? "w-12 bg-gold" : "w-6 bg-white/40 hover:bg-white/70"}`}
          />
        ))}
      </div>
    </section>
  );
}
