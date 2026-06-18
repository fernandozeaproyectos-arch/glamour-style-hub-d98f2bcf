import { Link } from "@tanstack/react-router";
import { Crown } from "lucide-react";

interface Pageant {
  name: string;
  query: string;
  image: string;
}

const PAGEANTS: Pageant[] = [
  { name: "Miss Universe", query: "miss universe", image: "https://images.unsplash.com/photo-1530043376033-9c45ea27b18b?auto=format&fit=crop&w=800&q=80" },
  { name: "Miss World", query: "miss world", image: "https://images.unsplash.com/photo-1469371670807-013ccf25f16a?auto=format&fit=crop&w=800&q=80" },
  { name: "Miss Grand International", query: "miss grand", image: "https://images.unsplash.com/photo-1492106087820-71f1a00d2b11?auto=format&fit=crop&w=800&q=80" },
  { name: "Miss Supranational", query: "miss supranational", image: "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=800&q=80" },
  { name: "Miss Earth", query: "miss earth", image: "https://images.unsplash.com/photo-1502082553048-f009c37129b9?auto=format&fit=crop&w=800&q=80" },
  { name: "Miss International", query: "miss international", image: "https://images.unsplash.com/photo-1571513722275-4b8c2b5d3b29?auto=format&fit=crop&w=800&q=80" },
];

export function PageantsSection() {
  return (
    <section className="bg-ivory py-16 sm:py-20">
      <div className="mx-auto max-w-[1400px] px-5 sm:px-8">
        <div className="flex items-center gap-5 mb-10">
          <h2 className="font-display text-2xl sm:text-3xl tracking-[0.02em] text-ink uppercase">
            <Crown className="inline-block mr-2 -mt-1 text-gold-deep" size={20} />
            Especial Certámenes
          </h2>
          <div className="h-px flex-1 max-w-[140px] bg-gold/60" />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
          {PAGEANTS.map((p) => (
            <Link
              key={p.name}
              to="/buscar"
              search={{ q: p.query }}
              className="group relative block aspect-[4/5] overflow-hidden rounded-[16px] bg-ink"
            >
              <img
                src={p.image}
                alt={p.name}
                loading="lazy"
                className="absolute inset-0 h-full w-full object-cover opacity-90 group-hover:scale-105 group-hover:opacity-100 transition-all duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-4 text-center">
                <h3 className="font-semibold text-white text-[11px] sm:text-[12px] tracking-[0.18em] uppercase leading-tight group-hover:text-gold-bright transition-colors">
                  {p.name}
                </h3>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
