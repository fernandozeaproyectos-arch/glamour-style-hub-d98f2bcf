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
    <section className="relative bg-ink overflow-hidden aspect-[4/3] sm:aspect-auto sm:h-[92vh] sm:min-h-[640px] sm:max-h-[860px]">
      <div className="overflow-hidden h-full" ref={emblaRef}>
        <div className="flex h-full items-stretch">


          {articles.map((article, i) => {
            const catLabel = categoryLabels[article.category_slug] ?? article.category_slug;
            const imgSrc = getRenderableArticleImage(article);
            return (
              <div key={article.slug} className="relative flex-[0_0_100%] min-w-0 h-full">

                <Link
                  to="/articulo/$slug"
                  params={{ slug: article.slug }}
                  className="group block relative h-full"
                >
                  {/* Imagen */}
                  <div className="relative w-full h-full editorial-img bg-ink">
                    <img
                      src={imgSrc}
                      alt={article.cover_image_alt ?? article.title}
                      loading={i === 0 ? "eager" : "lazy"}
                      onError={(event) => recoverArticleImage(event.currentTarget, article)}
                      className="h-full w-full object-cover object-center sm:object-top"
                      width={1920}
                      height={1200}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/55 to-ink/15" />
                    <div className="hidden sm:block absolute inset-0 bg-gradient-to-r from-ink/70 via-transparent to-transparent" />
                  </div>
                  {/* Texto superpuesto en móvil y desktop */}
                  <div className="absolute inset-x-0 bottom-0">
                    <div className="mx-auto max-w-[1400px] px-6 pb-14 sm:px-10 sm:pb-32 text-white">
                      <div className={`max-w-3xl ${i === selected ? "reveal-up" : ""}`}>
                        <span className="eyebrow !text-gold-bright">{catLabel}</span>
                        <h1 className={`mt-2 sm:mt-0 font-display font-medium leading-[1.1] sm:leading-[1.05] tracking-[-0.02em] text-white group-hover:text-gold-bright transition-colors duration-700 uppercase break-normal [overflow-wrap:normal] [hyphens:none] drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)] ${heroTitleSize(article.title)}`}>
                          {heroTitleText(article.title)}
                        </h1>

                        <p className="hidden sm:block mt-4 sm:mt-6 text-sm sm:text-lg max-w-xl text-white/85 line-clamp-2 leading-relaxed">
                          {article.excerpt}
                        </p>
                        <span
                          className="mt-4 sm:mt-8 inline-flex items-center gap-3 px-5 sm:px-7 py-2.5 sm:py-3.5 text-[10px] sm:text-[11px] uppercase tracking-[0.26em] font-semibold text-ink transition-all duration-300 hover:brightness-110"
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


// Tamaño determinista según la longitud del titular: nunca corta palabras.
function heroTitleSize(title: string) {
  const n = title.length;
  if (n <= 45) return "text-xl sm:text-4xl lg:text-5xl xl:text-[3.5rem] max-w-[18ch]";
  if (n <= 75) return "text-lg sm:text-3xl lg:text-4xl xl:text-[2.75rem] max-w-[24ch]";
  return "text-base sm:text-2xl lg:text-3xl xl:text-[2.25rem] max-w-[30ch]";
}

// Solo títulos excepcionalmente largos se abrevian, en límite de palabra.
function heroTitleText(title: string) {
  const MAX = 110;
  if (title.length <= MAX) return title;
  const cut = title.slice(0, MAX);
  return cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:.\-–—\s]+$/, "") + "…";
}
