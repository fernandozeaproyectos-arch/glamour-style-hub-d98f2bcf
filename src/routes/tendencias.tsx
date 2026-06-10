import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";

export const Route = createFileRoute("/tendencias")({
  head: () => ({
    meta: [
      { title: "Tendencias — Glamour y Estilo" },
      { name: "description", content: "Las últimas tendencias de moda para 2026. Pasarelas, street style y los looks que marcan la diferencia." },
      { property: "og:title", content: "Tendencias — Glamour y Estilo" },
      { property: "og:description", content: "Las últimas tendencias de moda para 2026." },
    ],
  }),
  component: TendenciasPage,
});

const trends = [
  {
    title: "Siluetas estructuradas",
    description: "El poder de las formas geométricas en la moda contemporánea. Abrigos con hombros marcados, faldas plisadas y chaquetas entalladas definen esta tendencia.",
    image: "https://images.unsplash.com/photo-1496747611176-843222e1e57c?w=800&h=600&fit=crop&q=80",
    tag: "Primavera 2026",
  },
  {
    title: "Neutros elevados",
    description: "El beige, el café y el gris se reinventan con texturas ricas y acabados inesperados. Una paleta sofisticada que nunca falla.",
    image: "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=800&h=600&fit=crop&q=80",
    tag: "Color",
  },
  {
    title: "El regreso del maxi",
    description: "Vestidos y faldas largas dominan la temporada. Movimiento, elegancia y un aire etéreo que captura todas las miradas.",
    image: "https://images.unsplash.com/photo-1509631179647-0177331693ae?w=800&h=600&fit=crop&q=80",
    tag: "Silueta",
  },
  {
    title: "Deconstrucción elegante",
    description: "Diseños que juegan con la asimetría, los cortes inesperados y las capas. La imperfección como forma de arte.",
    image: "https://images.unsplash.com/photo-1529139574466-a303027c1d8b?w=800&h=600&fit=crop&q=80",
    tag: "Diseño",
  },
  {
    title: "Texturas mixtas",
    description: "Combinar cuero con seda, lino con terciopelo. La clave está en contrastar materiales para crear looks memorables.",
    image: "https://images.unsplash.com/photo-1558618666-fcd25c85f82e?w=800&h=600&fit=crop&q=80",
    tag: "Textura",
  },
  {
    title: "Estética nocturna",
    description: "Negro total con detalles metálicos y transparencias estratégicas. El glamour nocturno se reinventa con modernidad.",
    image: "https://images.unsplash.com/photo-1552374196-1ab2a1c593e8?w=800&h=600&fit=crop&q=80",
    tag: "Noche",
  },
];

function TendenciasPage() {
  return (
    <>
      <Navbar />
      <main>
        <section className="relative overflow-hidden">
          <img
            src="https://images.unsplash.com/photo-1469334031218-e382a71b716b?w=1600&h=700&fit=crop&q=80"
            alt="Tendencias de moda"
            className="h-[50vh] w-full object-cover md:h-[60vh]"
          />
          <div className="absolute inset-0 bg-noir/50" />
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6">
            <span className="mb-3 text-xs font-medium tracking-[0.3em] text-gold uppercase">
              Moda
            </span>
            <h1 className="font-display text-4xl text-foreground md:text-6xl">
              Tendencias
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-foreground/70 md:text-base">
              Lo que se lleva, lo que viene y lo que marcará la diferencia esta temporada.
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-6 py-16 md:py-24">
          <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-3">
            {trends.map((trend, i) => (
              <article key={i} className="group">
                <div className="image-hover-zoom aspect-[4/3] overflow-hidden">
                  <img
                    src={trend.image}
                    alt={trend.title}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="mt-5">
                  <span className="text-xs font-medium tracking-wider text-gold uppercase">
                    {trend.tag}
                  </span>
                  <h2 className="mt-2 font-display text-2xl text-foreground transition-colors group-hover:text-gold">
                    {trend.title}
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    {trend.description}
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
