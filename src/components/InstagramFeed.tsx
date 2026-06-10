import { Instagram } from "lucide-react";

const INSTAGRAM_URL = "https://www.instagram.com/glamouryestilo.official/";

/**
 * Sección visual del feed de Instagram.
 * Por ahora muestra un grid de placeholders que apuntan a la cuenta real.
 * Cuando se conecte la API de Instagram (Graph API) se reemplazarán por posts reales.
 */
export function InstagramFeed() {
  return (
    <section className="bg-ink text-primary-foreground py-20">
      <div className="mx-auto max-w-7xl px-4">
        <div className="text-center mb-12">
          <span className="eyebrow">Síguenos</span>
          <h2 className="mt-3 font-display text-2xl sm:text-4xl lg:text-5xl text-white break-words">
            @glamouryestilo.official
          </h2>
          <p className="mt-4 font-serif-editorial text-lg text-white/70 max-w-xl mx-auto">
            La conversación continúa en Instagram. Únete a la comunidad.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-1.5 max-w-6xl mx-auto">
          {Array.from({ length: 6 }).map((_, i) => (
            <a
              key={i}
              href={INSTAGRAM_URL}
              target="_blank" rel="noopener noreferrer"
              className="group relative aspect-square bg-gradient-to-br from-white/5 to-white/[0.02] border border-white/10 overflow-hidden flex items-center justify-center"
              aria-label="Visitar perfil de Instagram"
            >
              <Instagram size={32} className="text-white/30 group-hover:text-gold group-hover:scale-110 transition-all duration-300" />
              <div className="absolute inset-0 bg-gold/0 group-hover:bg-gold/10 transition-colors" />
            </a>
          ))}
        </div>

        <div className="text-center mt-10">
          <a
            href={INSTAGRAM_URL}
            target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-8 py-3 border border-gold text-gold hover:bg-gold hover:text-ink transition-colors text-sm uppercase tracking-widest"
          >
            <Instagram size={16} /> Seguir en Instagram
          </a>
        </div>
      </div>
    </section>
  );
}
