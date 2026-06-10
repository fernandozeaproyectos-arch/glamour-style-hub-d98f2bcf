import { createFileRoute } from "@tanstack/react-router";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";

export const Route = createFileRoute("/belleza")({
  head: () => ({
    meta: [
      { title: "Belleza — Glamour y Estilo" },
      { name: "description", content: "Trucos de belleza, rutinas de skincare, maquillaje y cuidado personal para lucir radiante." },
      { property: "og:title", content: "Belleza — Glamour y Estilo" },
      { property: "og:description", content: "Trucos de belleza, rutinas de skincare y maquillaje." },
    ],
  }),
  component: BellezaPage,
});

const beautyArticles = [
  {
    title: "La rutina coreana simplificada",
    excerpt: "Adopta los pasos esenciales del famoso método coreano sin complicarte la vida. Resultados visibles en semanas.",
    image: "https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=800&h=600&fit=crop&q=80",
    category: "Skincare",
  },
  {
    title: "Maquillaje para el día a día",
    excerpt: "Un look natural y fresco que puedes lograr en menos de 10 minutos. Los productos imprescindibles para tu neceser.",
    image: "https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=800&h=600&fit=crop&q=80",
    category: "Maquillaje",
  },
  {
    title: "Aceites esenciales para el cabello",
    excerpt: "Descubre qué aceites naturales funcionan mejor para tu tipo de cabello y cómo aplicarlos correctamente.",
    image: "https://images.unsplash.com/photo-1560066984-138dadb4c035?w=800&h=600&fit=crop&q=80",
    category: "Cabello",
  },
  {
    title: "Tratamientos faciales en casa",
    excerpt: "Recetas caseras y productos profesionales para un spa facial sin salir de casa. Relax garantizado.",
    image: "https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?w=800&h=600&fit=crop&q=80",
    category: "Tratamientos",
  },
  {
    title: "Tendencias en uñas 2026",
    excerpt: "Desde el minimalismo geométrico hasta los diseños 3D. Todo lo que necesitas saber sobre nail art esta temporada.",
    image: "https://images.unsplash.com/photo-1604654894610-df63bc536371?w=800&h=600&fit=crop&q=80",
    category: "Nail Art",
  },
  {
    title: "Perfumes que definen personalidad",
    excerpt: "Guía para encontrar tu fragancia signature. Notas olfativas, familias aromáticas y recomendaciones por estilo.",
    image: "https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?w=800&h=600&fit=crop&q=80",
    category: "Fragancias",
  },
];

function BellezaPage() {
  return (
    <>
      <Navbar />
      <main>
        <section className="relative overflow-hidden">
          <img
            src="https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=1600&h=700&fit=crop&q=80"
            alt="Belleza y cuidado personal"
            className="h-[50vh] w-full object-cover md:h-[60vh]"
          />
          <div className="absolute inset-0 bg-noir/50" />
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6">
            <span className="mb-3 text-xs font-medium tracking-[0.3em] text-gold uppercase">
              Cuidado Personal
            </span>
            <h1 className="font-display text-4xl text-foreground md:text-6xl">
              Belleza
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-foreground/70 md:text-base">
              Rutinas, trucos y productos para lucir radiante cada día.
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-6 py-16 md:py-24">
          <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-3">
            {beautyArticles.map((article, i) => (
              <article key={i} className="group">
                <div className="image-hover-zoom aspect-[4/3] overflow-hidden">
                  <img
                    src={article.image}
                    alt={article.title}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="mt-5">
                  <span className="text-xs font-medium tracking-wider text-gold uppercase">
                    {article.category}
                  </span>
                  <h2 className="mt-2 font-display text-2xl text-foreground transition-colors group-hover:text-gold">
                    {article.title}
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    {article.excerpt}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
