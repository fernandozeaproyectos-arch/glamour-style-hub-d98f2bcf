import { Link } from "@tanstack/react-router";
import { VogueSectionHeader } from "./VogueSection";

interface Pageant {
  name: string;
  query: string;
  image: string;
}

const PAGEANTS: Pageant[] = [
  { name: "Miss Universe", query: "miss universe", image: "https://images.unsplash.com/photo-1605497788044-5a32c7078486?auto=format&fit=crop&w=900&q=80" },
  { name: "Miss World", query: "miss world", image: "https://images.unsplash.com/photo-1551803091-e20673f15770?auto=format&fit=crop&w=900&q=80" },
  { name: "Miss Grand International", query: "miss grand", image: "https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=900&q=80" },
  { name: "Miss Supranational", query: "miss supranational", image: "https://images.unsplash.com/photo-1612722432474-b971cdcea546?auto=format&fit=crop&w=900&q=80" },
  { name: "Miss Earth", query: "miss earth", image: "https://images.unsplash.com/photo-1594744803329-e58b31de8bf5?auto=format&fit=crop&w=900&q=80" },
  { name: "Miss International", query: "miss international", image: "https://images.unsplash.com/photo-1554080353-a576cf803bda?auto=format&fit=crop&w=900&q=80" },
];

export function PageantsSection() {
  return (
    <section className="vogue-section bg-ivory">
      <div className="mx-auto max-w-[1400px] px-5 sm:px-8">
        <VogueSectionHeader
          title="Certámenes de Belleza"
          href={{ to: "/$category", params: { category: "certamenes" } }}
          linkLabel="Ver cobertura"
        />

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-x-5 gap-y-9">
          {PAGEANTS.map((p) => (
            <Link
              key={p.name}
              to="/buscar"
              search={{ q: p.query }}
              className="vogue-card group block"
            >
              <div className="vogue-card-img" style={{ aspectRatio: "3 / 4" }}>
                <img src={p.image} alt={p.name} loading="lazy" />
              </div>
              <div className="pt-4">
                <span className="vogue-eyebrow text-[10.5px]">Certamen</span>
                <h3 className="vogue-card-title mt-2 text-[15px] sm:text-base leading-snug">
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
