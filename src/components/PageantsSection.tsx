import { Link } from "@tanstack/react-router";
import { Crown } from "lucide-react";

interface Pageant {
  name: string;
  query: string;
  image: string;
}

const PAGEANTS: Pageant[] = [
  { name: "Miss Universe", query: "miss universe", image: "https://images.unsplash.com/photo-1605497788044-5a32c7078486?auto=format&fit=crop&w=800&q=80" },
  { name: "Miss World", query: "miss world", image: "https://images.unsplash.com/photo-1551803091-e20673f15770?auto=format&fit=crop&w=800&q=80" },
  { name: "Miss Grand International", query: "miss grand", image: "https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=800&q=80" },
  { name: "Miss Supranational", query: "miss supranational", image: "https://images.unsplash.com/photo-1612722432474-b971cdcea546?auto=format&fit=crop&w=800&q=80" },
  { name: "Miss Earth", query: "miss earth", image: "https://images.unsplash.com/photo-1594744803329-e58b31de8bf5?auto=format&fit=crop&w=800&q=80" },
  { name: "Miss International", query: "miss international", image: "https://images.unsplash.com/photo-1554080353-a576cf803bda?auto=format&fit=crop&w=800&q=80" },
];

export function PageantsSection() {
  return (
    <section className="bg-ivory py-16 sm:py-20">
      <div className="mx-auto max-w-[1400px] px-5 sm:px-8">
        <div className="flex items-center gap-5 mb-10">
          <h2 className="font-display text-2xl sm:text-3xl tracking-[0.02em] uppercase" style={{ color: 'var(--gold-deep)' }}>
            <Crown className="inline-block mr-2 -mt-1" size={20} style={{ color: 'var(--gold-deep)' }} />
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
