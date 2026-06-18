import { Link } from "@tanstack/react-router";
import { Crown, ArrowUpRight } from "lucide-react";

interface Pageant {
  name: string;
  tagline: string;
  query: string;
  image: string;
  accent: string;
}

const PAGEANTS: Pageant[] = [
  {
    name: "Miss Universe",
    tagline: "El certamen más prestigioso del mundo",
    query: "miss universe",
    image: "https://images.unsplash.com/photo-1530043376033-9c45ea27b18b?auto=format&fit=crop&w=1600&q=80",
    accent: "from-rose-500/30 to-amber-500/10",
  },
  {
    name: "Miss World",
    tagline: "Belleza con propósito desde 1951",
    query: "miss world",
    image: "https://images.unsplash.com/photo-1469371670807-013ccf25f16a?auto=format&fit=crop&w=1600&q=80",
    accent: "from-sky-500/30 to-indigo-500/10",
  },
  {
    name: "Miss Grand International",
    tagline: "Stop the war and violence",
    query: "miss grand",
    image: "https://images.unsplash.com/photo-1492106087820-71f1a00d2b11?auto=format&fit=crop&w=1600&q=80",
    accent: "from-fuchsia-500/30 to-purple-500/10",
  },
  {
    name: "Miss Earth",
    tagline: "Belleza por la causa ambiental",
    query: "miss earth",
    image: "https://images.unsplash.com/photo-1502082553048-f009c37129b9?auto=format&fit=crop&w=1600&q=80",
    accent: "from-emerald-500/30 to-teal-500/10",
  },
  {
    name: "Miss International",
    tagline: "Embajadora de la paz mundial",
    query: "miss international",
    image: "https://images.unsplash.com/photo-1571513722275-4b8c2b5d3b29?auto=format&fit=crop&w=1600&q=80",
    accent: "from-amber-500/30 to-orange-500/10",
  },
  {
    name: "Miss Supranational",
    tagline: "El nuevo gran cinco",
    query: "miss supranational",
    image: "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1600&q=80",
    accent: "from-violet-500/30 to-pink-500/10",
  },
];

export function PageantsSection() {
  return (
    <section className="bg-ink text-white py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="text-center mb-16 sm:mb-20">
          <span className="inline-flex items-center gap-2 eyebrow !text-gold-bright">
            <Crown size={14} /> Especial Certámenes
          </span>
          <h2 className="mt-5 font-display font-medium text-5xl sm:text-6xl lg:text-7xl tracking-[-0.02em] text-white">
            Reinas del <span className="italic text-gold">mundo</span>
          </h2>
          <p className="mt-5 font-display italic text-lg sm:text-xl text-white/70 max-w-2xl mx-auto">
            Cobertura exclusiva de los certámenes de belleza más importantes del planeta.
          </p>
          <div className="divider-gold mt-8 max-w-xs mx-auto" />
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {PAGEANTS.map((p, i) => (
            <Link
              key={p.name}
              to="/buscar"
              search={{ q: p.query }}
              className="group relative block rounded-[22px] overflow-hidden aspect-[4/5] card-luxe"
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <img
                src={p.image}
                alt={p.name}
                loading="lazy"
                className="img-zoom absolute inset-0 h-full w-full object-cover"
              />
              <div className={`absolute inset-0 bg-gradient-to-br ${p.accent} mix-blend-overlay`} />
              <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/40 to-transparent" />
              <div className="absolute inset-0 border border-white/10 group-hover:border-gold/60 rounded-[22px] transition-colors duration-500" />

              <div className="absolute inset-x-0 bottom-0 p-7">
                <Crown size={22} className="text-gold-bright mb-4" />
                <h3 className="font-display text-3xl sm:text-4xl text-white group-hover:text-gold-bright transition-colors duration-500">
                  {p.name}
                </h3>
                <p className="mt-2 font-display italic text-white/75 text-base">{p.tagline}</p>
                <div className="mt-5 inline-flex items-center gap-2 text-[10px] uppercase tracking-[0.28em] text-gold-bright">
                  Ver cobertura
                  <ArrowUpRight size={14} className="group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
