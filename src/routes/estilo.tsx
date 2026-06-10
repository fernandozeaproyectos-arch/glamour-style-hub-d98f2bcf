import { createFileRoute } from "@tanstack/react-router";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";

export const Route = createFileRoute("/estilo")({
  head: () => ({
    meta: [
      { title: "Estilo — Glamour y Estilo" },
      { name: "description", content: "Consejos de estilo de vida, bienestar, viajes y cultura para una vida con glamour." },
      { property: "og:title", content: "Estilo — Glamour y Estilo" },
      { property: "og:description", content: "Consejos de estilo de vida, bienestar y cultura." },
    ],
  }),
  component: EstiloPage,
});

const lifestyleArticles = [
  {
    title: "Destinos de moda para este verano",
    excerpt: "Desde playas paradisíacas hasta ciudades vibrantes. Los lugares donde el estilo y la aventura se encuentran.",
    image: "https://images.unsplash.com/photo-1506929562872-bb421503ef21?w=800&h=600&fit=crop&q=80",
    category: "Viajes",
  },
  {
    title: "El arte de la mesa puesta",
    excerpt: "Cómo crear ambientes memorables para tus cenas. Decoración, vajilla y detalles que marcan la diferencia.",
    image: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=800&h=600&fit=crop&q=80",
    category: "Hogar",
  },
  {
    title: "Wellness en la era digital",
    excerpt: "Desconexión consciente, mindfulness y hábitos que te ayudan a mantener el equilibrio en un mundo hiperconectado.",
    image: "https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?w=800&h=600&fit=crop&q=80",
    category: "Bienestar",
  },
  {
    title: "Cafés con estilo alrededor del mundo",
    excerpt: "Los coffee shops más instagrammables y con mejor café. Una guía para los amantes de la cafeína y el diseño.",
    image: "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=800&h=600&fit=crop&q=80",
    category: "Cultura",
  },
  {
    title: "El poder de los pequeños rituales",
    excerpt: "Cómo incorporar momentos de intención en tu día a día para elevar tu calidad de vida y tu estado de ánimo.",
    image: "https://images.unsplash.com/photo-1507652313519-d4e9174996dd?w=800&h=600&fit=crop&q=80",
    category: "Bienestar",
  },
  {
    title: "Libros que definen el estilo",
    excerpt: "Las lecturas imprescindibles sobre moda, diseño y cultura visual. Para tu biblioteca de referencia.",
    image: "https://images.unsplash.com/photo-1512820790803-83ca734da794?w=800&h=600&fit=crop&q=80",
    category: "Cultura",
  },
];

function EstiloPage() {
  return (
    <>
      <Navbar />
      <main>
        <section className="relative overflow-hidden">
          <img
            src="https://images.unsplash.com/photo-1507652313519-d4e9174996dd?w=1600&h=700&fit=crop&q=80"
            alt="Estilo de vida"
            className="h-[50vh] w-full object-cover md:h-[60vh]"
          />
          <div className="absolute inset-0 bg-noir/50" />
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6">
            <span className="mb-3 text-xs font-medium tracking-[0.3em] text-gold uppercase">
              Vida con Glamour
            </span>
            <h1 className="font-display text-4xl text-foreground md:text-6xl">
              Estilo
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-foreground/70 md:text-base">
              Bienestar, viajes, cultura y todo lo que hace la vida más bella.
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-6 py-16 md:py-24">
          <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-3">
            {lifestyleArticles.map((article, i) => (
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
