import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Glamour y Estilo — Revista de Moda" },
      { name: "description", content: "Descubre las últimas tendencias de moda, belleza y estilo de vida en Glamour y Estilo." },
      { property: "og:title", content: "Glamour y Estilo — Revista de Moda" },
      { property: "og:description", content: "Descubre las últimas tendencias de moda, belleza y estilo de vida." },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <>
      <Navbar />
      <main>
        <HeroSection />
        <FeaturedArticles />
        <TrendingSection />
        <EditorialGrid />
        <NewsletterSection />
      </main>
      <Footer />
    </>
  );
}

function HeroSection() {
  return (
    <section className="relative mx-auto max-w-7xl px-6 pt-12 pb-16 md:pt-20 md:pb-24">
      <div className="relative overflow-hidden">
        <img
          src="https://images.unsplash.com/photo-1509631179647-0177331693ae?w=1600&h=900&fit=crop&q=80"
          alt="Editorial de moda - modelo en pasarela"
          className="h-[60vh] w-full object-cover md:h-[75vh]"
        />
        <div className="absolute inset-0 bg-noir/40" />
        <div className="absolute inset-0 flex flex-col items-start justify-end p-8 md:p-16">
          <span className="mb-4 inline-block border-b border-gold pb-1 text-xs font-medium tracking-[0.3em] text-gold uppercase">
            Edición Primavera 2026
          </span>
          <h1 className="max-w-3xl font-display text-4xl leading-tight text-foreground text-shadow-hero md:text-6xl lg:text-7xl">
            El arte de vestir con intención
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-foreground/80 md:text-base">
            Descubre los looks que definirán esta temporada. Desde pasarelas internacionales hasta el street style de las grandes capitales.
          </p>
          <Link
            to="/tendencias"
            className="mt-8 inline-flex items-center border border-gold bg-transparent px-8 py-3 text-sm font-medium tracking-wider text-gold uppercase transition-colors hover:bg-gold hover:text-noir"
          >
            Explorar tendencias
          </Link>
        </div>
      </div>
    </section>
  );
}

const featuredArticles = [
  {
    id: 1,
    category: "Tendencias",
    title: "Los colores que dominarán este año",
    excerpt: "Desde tonos tierra vibrantes hasta pasteles sofisticados, descubre la paleta que marcará la moda en 2026.",
    image: "https://images.unsplash.com/photo-1558618666-fcd25c85f82e?w=800&h=600&fit=crop&q=80",
    date: "5 junio 2026",
    to: "/tendencias",
  },
  {
    id: 2,
    category: "Belleza",
    title: "La rutina facial minimalista que funciona",
    excerpt: "Menos es más: los 3 pasos esenciales para una piel radiante sin complicaciones.",
    image: "https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=800&h=600&fit=crop&q=80",
    date: "3 junio 2026",
    to: "/belleza",
  },
  {
    id: 3,
    category: "Estilo",
    title: "Cómo construir un armario cápsula atemporal",
    excerpt: "Las piezas indispensables que nunca pasan de moda y se combinan entre sí infinitamente.",
    image: "https://images.unsplash.com/photo-1529139574466-a303027c1d8b?w=800&h=600&fit=crop&q=80",
    date: "1 junio 2026",
    to: "/estilo",
  },
];

function FeaturedArticles() {
  return (
    <section className="mx-auto max-w-7xl px-6 py-16 md:py-24">
      <div className="mb-12 flex items-end justify-between">
        <div>
          <span className="text-xs font-medium tracking-[0.3em] text-gold uppercase">
            Destacados
          </span>
          <h2 className="mt-2 font-display text-3xl text-foreground md:text-4xl">
            Artículos del mes
          </h2>
        </div>
        <Link
          to="/tendencias"
          className="hidden border-b border-gold pb-1 text-sm text-gold transition-colors hover:text-gold-light md:inline-block"
        >
          Ver todos
        </Link>
      </div>

      <div className="grid gap-8 md:grid-cols-3">
        {featuredArticles.map((article) => (
          <Link key={article.id} to={article.to} className="group">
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
              <h3 className="mt-2 font-display text-xl leading-snug text-foreground transition-colors group-hover:text-gold">
                {article.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground line-clamp-2">
                {article.excerpt}
              </p>
              <span className="mt-3 block text-xs text-muted-foreground/60">{article.date}</span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

function TrendingSection() {
  return (
    <section className="border-y border-border bg-noir-light">
      <div className="mx-auto max-w-7xl px-6 py-16 md:py-24">
        <div className="mb-12">
          <span className="text-xs font-medium tracking-[0.3em] text-gold uppercase">
            En tendencia
          </span>
          <h2 className="mt-2 font-display text-3xl text-foreground md:text-4xl">
            Lo más visto esta semana
          </h2>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <Link to="/estilo" className="group relative overflow-hidden">
            <img
              src="https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=800&h=1000&fit=crop&q=80"
              alt="Street style - moda urbana"
              className="h-[500px] w-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-noir/30 transition-colors group-hover:bg-noir/50" />
            <div className="absolute inset-0 flex flex-col justify-end p-8">
              <span className="mb-2 text-xs font-medium tracking-wider text-gold uppercase">
                Street Style
              </span>
              <h3 className="font-display text-2xl text-foreground md:text-3xl">
                Looks que capturamos en Milán
              </h3>
            </div>
          </Link>

          <div className="flex flex-col gap-6">
            <Link to="/belleza" className="group relative overflow-hidden flex-1">
              <img
                src="https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=800&h=500&fit=crop&q=80"
                alt="Belleza y maquillaje"
                className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-noir/30 transition-colors group-hover:bg-noir/50" />
              <div className="absolute inset-0 flex flex-col justify-end p-6">
                <span className="mb-2 text-xs font-medium tracking-wider text-gold uppercase">
                  Belleza
                </span>
                <h3 className="font-display text-xl text-foreground">
                  El maquillaje dewy que triunfa en verano
                </h3>
              </div>
            </Link>

            <Link to="/tendencias" className="group relative overflow-hidden flex-1">
              <img
                src="https://images.unsplash.com/photo-1496747611176-843222e1e57c?w=800&h=500&fit=crop&q=80"
                alt="Tendencias de moda"
                className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-noir/30 transition-colors group-hover:bg-noir/50" />
              <div className="absolute inset-0 flex flex-col justify-end p-6">
                <span className="mb-2 text-xs font-medium tracking-wider text-gold uppercase">
                  Tendencias
                </span>
                <h3 className="font-display text-xl text-foreground">
                  Volumen y estructura: la silueta del momento
                </h3>
              </div>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

const editorialItems = [
  {
    title: "Los accesorios que elevan cualquier look",
    image: "https://images.unsplash.com/photo-1483985988355-763728e1935b?w=600&h=800&fit=crop&q=80",
    to: "/estilo",
  },
  {
    title: "Tendencias en color de cabello",
    image: "https://images.unsplash.com/photo-1560066984-138dadb4c035?w=600&h=800&fit=crop&q=80",
    to: "/belleza",
  },
  {
    title: "La vuelta de los años 90",
    image: "https://images.unsplash.com/photo-1552374196-1ab2a1c593e8?w=600&h=800&fit=crop&q=80",
    to: "/tendencias",
  },
  {
    title: "Estilo de oficina reinventado",
    image: "https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=600&h=800&fit=crop&q=80",
    to: "/estilo",
  },
];

function EditorialGrid() {
  return (
    <section className="mx-auto max-w-7xl px-6 py-16 md:py-24">
      <div className="mb-12 text-center">
        <span className="text-xs font-medium tracking-[0.3em] text-gold uppercase">
          Editorial
        </span>
        <h2 className="mt-2 font-display text-3xl text-foreground md:text-4xl">
          Inspiración sin fin
        </h2>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {editorialItems.map((item, i) => (
          <Link key={i} to={item.to} className="group relative overflow-hidden">
            <div className="image-hover-zoom aspect-[3/4] overflow-hidden">
              <img
                src={item.image}
                alt={item.title}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="absolute inset-x-0 bottom-0 bg-noir/60 p-4 backdrop-blur-sm">
              <h3 className="font-display text-base leading-snug text-foreground transition-colors group-hover:text-gold">
                {item.title}
              </h3>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

function NewsletterSection() {
  return (
    <section className="border-t border-border bg-noir-light">
      <div className="mx-auto max-w-2xl px-6 py-16 text-center md:py-24">
        <span className="text-xs font-medium tracking-[0.3em] text-gold uppercase">
          Newsletter
        </span>
        <h2 className="mt-3 font-display text-3xl text-foreground md:text-4xl">
          Recibe lo mejor de la moda
        </h2>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
          Una selección curada de tendencias, belleza y estilo directamente en tu bandeja de entrada cada semana.
        </p>
        <form className="mt-8 flex flex-col gap-3 sm:flex-row" onSubmit={(e) => e.preventDefault()}>
          <input
            type="email"
            placeholder="tu@email.com"
            className="flex-1 border border-border bg-background px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/50 outline-none focus:border-gold"
          />
          <button
            type="submit"
            className="border border-gold bg-transparent px-8 py-3 text-sm font-medium tracking-wider text-gold uppercase transition-colors hover:bg-gold hover:text-noir"
          >
            Suscribirse
          </button>
        </form>
      </div>
    </section>
  );
}
