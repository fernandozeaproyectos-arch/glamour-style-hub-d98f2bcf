import { createFileRoute } from "@tanstack/react-router";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";

export const Route = createFileRoute("/sobre-nosotros")({
  head: () => ({
    meta: [
      { title: "Sobre Nosotros — Glamour y Estilo" },
      { name: "description", content: "Conoce al equipo detrás de Glamour y Estilo, la revista digital de moda y estilo de vida." },
      { property: "og:title", content: "Sobre Nosotros — Glamour y Estilo" },
      { property: "og:description", content: "Conoce al equipo detrás de Glamour y Estilo." },
    ],
  }),
  component: SobreNosotrosPage,
});

const team = [
  {
    name: "Valentina Reyes",
    role: "Editora en Jefe",
    image: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=400&h=400&fit=crop&q=80",
  },
  {
    name: "Camila Soto",
    role: "Directora de Moda",
    image: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&h=400&fit=crop&q=80",
  },
  {
    name: "Lucía Herrera",
    role: "Beauty Editor",
    image: "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=400&h=400&fit=crop&q=80",
  },
  {
    name: "Sofía Mendoza",
    role: "Directora de Estilo",
    image: "https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=400&h=400&fit=crop&q=80",
  },
];

function SobreNosotrosPage() {
  return (
    <>
      <Navbar />
      <main>
        <section className="mx-auto max-w-3xl px-6 pt-20 pb-16 text-center md:pt-28 md:pb-24">
          <span className="text-xs font-medium tracking-[0.3em] text-gold uppercase">
            Quiénes somos
          </span>
          <h1 className="mt-4 font-display text-4xl text-foreground md:text-5xl">
            Sobre Nosotros
          </h1>
          <p className="mt-6 text-base leading-relaxed text-muted-foreground md:text-lg">
            Glamour y Estilo nació de una pasión compartida por la moda, la belleza y el arte de vivir bien. Somos una revista digital que cree en el poder de la estética para transformar el día a día.
          </p>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground md:text-lg">
            Nuestro equipo de redactores, estilistas y fotógrafos cura cada contenido con la misma dedicación con la que se selecciona un look perfecto. No seguimos tendencias: las interpretamos.
          </p>
        </section>

        <section className="border-t border-border bg-noir-light">
          <div className="mx-auto max-w-7xl px-6 py-16 md:py-24">
            <div className="mb-12 text-center">
              <span className="text-xs font-medium tracking-[0.3em] text-gold uppercase">
                El equipo
              </span>
              <h2 className="mt-2 font-display text-3xl text-foreground">
                Quién está detrás
              </h2>
            </div>
            <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
              {team.map((member, i) => (
                <div key={i} className="text-center">
                  <img
                    src={member.image}
                    alt={member.name}
                    className="mx-auto h-48 w-48 object-cover"
                  />
                  <h3 className="mt-5 font-display text-lg text-foreground">{member.name}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{member.role}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-4xl px-6 py-16 md:py-24">
          <div className="grid gap-12 text-center md:grid-cols-3">
            <div>
              <span className="font-display text-4xl text-gold">50K+</span>
              <p className="mt-2 text-sm text-muted-foreground">Lectores mensuales</p>
            </div>
            <div>
              <span className="font-display text-4xl text-gold">200+</span>
              <p className="mt-2 text-sm text-muted-foreground">Artículos publicados</p>
            </div>
            <div>
              <span className="font-display text-4xl text-gold">15</span>
              <p className="mt-2 text-sm text-muted-foreground">Países de alcance</p>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
