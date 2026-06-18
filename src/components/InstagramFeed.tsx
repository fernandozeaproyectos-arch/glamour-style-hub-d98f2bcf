import { ArrowRight } from "lucide-react";

const INSTAGRAM_URL = "https://www.instagram.com/glamouryestilo.official/";

const TILES = [
  "https://images.unsplash.com/photo-1492106087820-71f1a00d2b11?auto=format&fit=crop&w=600&q=80",
  "https://images.unsplash.com/photo-1469334031218-e382a71b716b?auto=format&fit=crop&w=600&q=80",
  "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=600&q=80",
  "https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=600&q=80",
  "https://images.unsplash.com/photo-1502823403499-6ccfcf4fb453?auto=format&fit=crop&w=600&q=80",
  "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?auto=format&fit=crop&w=600&q=80",
  "https://images.unsplash.com/photo-1496217590455-aa63a8350eea?auto=format&fit=crop&w=600&q=80",
  "https://images.unsplash.com/photo-1521577352947-9bb58764b69a?auto=format&fit=crop&w=600&q=80",
];

export function InstagramFeed() {
  return (
    <section className="bg-ivory py-16 sm:py-20">
      <div className="mx-auto max-w-[1400px] px-5 sm:px-8">
        <div className="flex items-center justify-between mb-8 gap-6 flex-wrap">
          <div className="flex items-baseline gap-5">
            <h2 className="font-display text-2xl sm:text-3xl tracking-[0.02em] text-ink">
              @glamouryestilo
            </h2>
            <span className="text-[10px] uppercase tracking-[0.26em] text-muted-foreground hidden sm:inline">
              Síguenos en Instagram
            </span>
          </div>
          <a
            href={INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-[10.5px] uppercase tracking-[0.26em] font-semibold text-gold-deep hover:text-ink transition-colors"
          >
            Ver más <ArrowRight size={13} />
          </a>
        </div>

        <div className="grid grid-cols-4 lg:grid-cols-8 gap-2 sm:gap-3">
          {TILES.map((src, i) => (
            <a
              key={i}
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="group relative aspect-square overflow-hidden rounded-[14px] bg-ink"
              aria-label="Ver en Instagram"
            >
              <img
                src={src}
                alt=""
                loading="lazy"
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
              />
              <div className="absolute inset-0 bg-ink/0 group-hover:bg-ink/40 transition-colors duration-500" />
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
