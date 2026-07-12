import { useEffect, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import Autoplay from "embla-carousel-autoplay";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, ArrowDown } from "lucide-react";
import type { ArticleCardData } from "./ArticleCard";
import { getRenderableArticleImage, recoverArticleImage } from "@/lib/article-images";

const categoryLabels: Record<string, string> = {
  moda: "Fashion", belleza: "Beauty", celebridades: "Celebridades",
  glamour: "Lifestyle", turismo: "Travel",
};

interface Props { articles: ArticleCardData[]; }

export function HeroSlider({ articles }: Props) {
  const [emblaRef, emblaApi] = useEmblaCarousel(
    { loop: true, align: "start" },
    [Autoplay({ delay: 6500, stopOnInteraction: false, stopOnMouseEnter: true })]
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
    <section className="relative bg-ink overflow-hidden sm:h-[92vh] sm:min-h-[640px] sm:max-h-[860px]">
      <div className="overflow-hidden h-auto sm:h-full" ref={emblaRef}>
        <div className="flex h-auto sm:h-full items-stretch">


          {articles.map((article, i) => {
            const catLabel = categoryLabels[article.category_slug] ?? article.category_slug;
            const imgSrc = getRenderableArticleImage(article);
            return (
              <div key={article.slug} className="relative flex-[0_0_100%] min-w-0 h-auto sm:h-full">

                <Link
                  to="/articulo/$slug"
                  params={{ slug: article.slug }}
                  className="group block relative h-full"
                >
                  {/* Imagen */}
                  <div className="relative w-full editorial-img bg-ink aspect-[4/3] sm:aspect-auto sm:h-full">
                    <img
                      src={imgSrc}
                      alt={article.cover_image_alt ?? article.title}
                      loading={i === 0 ? "eager" : "lazy"}
                      onError={(event) => recoverArticleImage(event.currentTarget, article)}
                      className="h-full w-full object-contain sm:object-cover object-center sm:object-top"
                      width={1920}
                      height={1200}
                    />
                    <div className="hidden sm:block absolute inset-0 bg-gradient-to-t from-ink via-ink/55 to-ink/15" />
                    <div className="hidden sm:block absolute inset-0 bg-gradient-to-r from-ink/70 via-transparent to-transparent" />
                  </div>
                  {/* Texto: estático debajo en móvil, superpuesto en desktop */}
                  <div className="bg-ink px-6 py-8 sm:p-0 sm:bg-transparent sm:absolute sm:inset-x-0 sm:bottom-0">
                    <div className="mx-auto max-w-[1400px] sm:px-10 sm:pb-32 text-white">
                      <div className={`max-w-3xl ${i === selected ? "reveal-up" : ""}`}>
                        <span className="eyebrow !text-gold-bright">{catLabel}</span>
                        <h1 className="mt-3 sm:mt-0 font-display font-medium text-2xl sm:text-4xl lg:text-5xl xl:text-[3.5rem] leading-[1.1] sm:leading-[1.05] tracking-[-0.02em] text-white group-hover:text-gold-bright transition-colors duration-700 uppercase line-clamp-3 max-w-[16ch]">
                          {article.title}
                        </h1>

                        <p className="mt-4 sm:mt-6 text-sm sm:text-lg max-w-xl text-white/85 line-clamp-2 leading-relaxed">
                          {article.excerpt}
                        </p>
                        <span
                          className="mt-6 sm:mt-8 inline-flex items-center gap-3 px-6 sm:px-7 py-3 sm:py-3.5 text-[11px] uppercase tracking-[0.26em] font-semibold text-ink transition-all duration-300 hover:brightness-110"
                          style={{ background: 'var(--gold)' }}
                        >
                          Ver más <ChevronRight size={14} />
                        </span>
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
        type="button" aria-label="Anterior"
        onClick={() => emblaApi?.scrollPrev()}
        className="hidden sm:flex absolute left-6 top-1/2 -translate-y-1/2 z-10 size-12 items-center justify-center rounded-full border border-white/30 bg-white/5 backdrop-blur text-white hover:bg-gold hover:text-ink hover:border-gold transition-all duration-300"
      >
        <ChevronLeft size={20} />
      </button>
      <button
        type="button" aria-label="Siguiente"
        onClick={() => emblaApi?.scrollNext()}
        className="hidden sm:flex absolute right-6 top-1/2 -translate-y-1/2 z-10 size-12 items-center justify-center rounded-full border border-white/30 bg-white/5 backdrop-blur text-white hover:bg-gold hover:text-ink hover:border-gold transition-all duration-300"
      >
        <ChevronRight size={20} />
      </button>

      <div className="absolute right-6 sm:right-10 bottom-8 z-10 flex items-center gap-4 text-white/80 font-mono text-xs tracking-widest">
        <span className="text-gold-bright">{String(selected + 1).padStart(2, "0")}</span>
        <span className="h-px w-12 bg-white/30" />
        <span>{String(snaps.length).padStart(2, "0")}</span>
      </div>
      <div className="absolute left-6 sm:left-10 bottom-8 z-10 flex gap-1.5">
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

      <div className="absolute left-1/2 -translate-x-1/2 bottom-6 z-10 hidden md:flex flex-col items-center gap-2 text-white/70 text-[10px] uppercase tracking-[0.3em]">
        <span>Scroll</span>
        <ArrowDown size={14} className="animate-bounce" />
      </div>
    </section>
  );
}

