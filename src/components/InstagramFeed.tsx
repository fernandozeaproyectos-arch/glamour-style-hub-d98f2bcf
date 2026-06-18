import { Instagram, Heart, MessageCircle } from "lucide-react";

const INSTAGRAM_URL = "https://www.instagram.com/glamouryestilo.official/";

// 3x3 grid de imágenes editoriales (placeholders curados desde Unsplash)
const TILES = [
  "https://images.unsplash.com/photo-1492106087820-71f1a00d2b11?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1469334031218-e382a71b716b?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1502823403499-6ccfcf4fb453?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1496217590455-aa63a8350eea?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1521577352947-9bb58764b69a?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1485518882345-15568b007407?auto=format&fit=crop&w=900&q=80",
];

export function InstagramFeed() {
  return (
    <section className="bg-ivory py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="text-center mb-14">
          <span className="inline-flex items-center gap-2 eyebrow">
            <Instagram size={14} /> Síguenos
          </span>
          <h2 className="mt-5 font-display text-4xl sm:text-5xl lg:text-6xl text-ink tracking-[-0.02em]">
            @glamouryestilo<span className="italic text-gold-deep">.official</span>
          </h2>
          <p className="mt-5 font-display italic text-lg text-muted-foreground max-w-xl mx-auto">
            La conversación continúa en Instagram. Únete a la comunidad.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3 sm:gap-4 max-w-4xl mx-auto">
          {TILES.map((src, i) => (
            <a
              key={i}
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="group relative aspect-square overflow-hidden rounded-[16px] sm:rounded-[20px] card-luxe"
              aria-label="Ver en Instagram"
            >
              <img
                src={src}
                alt=""
                loading="lazy"
                className="img-zoom absolute inset-0 h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-ink/0 group-hover:bg-ink/55 transition-colors duration-500" />
              <div className="absolute inset-0 grid place-items-center opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                <div className="flex items-center gap-5 text-white text-sm font-medium">
                  <span className="flex items-center gap-1.5"><Heart size={16} /> {Math.floor(Math.random() * 4) + 2}.{Math.floor(Math.random() * 9)}k</span>
                  <span className="flex items-center gap-1.5"><MessageCircle size={16} /> {Math.floor(Math.random() * 80) + 20}</span>
                </div>
              </div>
            </a>
          ))}
        </div>

        <div className="text-center mt-12">
          <a
            href={INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-solid"
          >
            <Instagram size={16} /> Seguir en Instagram
          </a>
        </div>
      </div>
    </section>
  );
}
