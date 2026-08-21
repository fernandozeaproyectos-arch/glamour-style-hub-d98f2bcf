import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { getPersonalities } from "@/lib/personalities.functions";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

const personalitiesQuery = queryOptions({
  queryKey: ["personalities"],
  queryFn: () => getPersonalities(),
});

export const Route = createFileRoute("/personalidades/")({
  head: () => ({
    meta: [
      { title: "Personalidades · Glamour & Estilo" },
      {
        name: "description",
        content:
          "Modelos y celebridades nacionales e internacionales que marcan tendencia. Conoce sus historias en Glamour & Estilo.",
      },
      { property: "og:title", content: "Personalidades · Glamour & Estilo" },
      { property: "og:description", content: "Modelos y celebridades que marcan tendencia. Conoce sus historias en Glamour & Estilo." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://glamouryestilo.com/personalidades" },
      { property: "og:image", content: "https://glamouryestilo.com/api/public/og/personalidades.jpg" },
      { property: "og:image:secure_url", content: "https://glamouryestilo.com/api/public/og/personalidades.jpg" },
        { property: "og:image:type", content: "image/jpeg" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: "Personalidades · Glamour & Estilo" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://glamouryestilo.com/api/public/og/personalidades.jpg" },
      { name: "twitter:image:alt", content: "Personalidades · Glamour & Estilo" },
    ],
    links: [{ rel: "canonical", href: "https://glamouryestilo.com/personalidades" }],
  }),

  loader: ({ context }) => context.queryClient.ensureQueryData(personalitiesQuery),
  component: PersonalidadesPage,
});

function PersonalidadesPage() {
  const { data } = useSuspenseQuery(personalitiesQuery);
  const items = data.personalities;

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <main className="flex-1">
        {/* Hero */}
        <section className="relative bg-ink text-primary-foreground py-24 sm:py-32 text-center overflow-hidden">
          <div className="absolute inset-0 opacity-20 bg-[radial-gradient(circle_at_50%_30%,var(--gold)_0%,transparent_60%)]" />
          <div className="relative">
            <span className="eyebrow">Glamour & Estilo</span>
            <h1 className="mt-4 font-display text-5xl sm:text-7xl lg:text-8xl text-gold">Personalidades</h1>
            <div className="divider-gold mt-8 max-w-xs mx-auto" />
            <p className="mt-8 font-serif-editorial text-xl sm:text-2xl max-w-3xl mx-auto px-4 text-white/80 leading-relaxed">
              Modelos y celebridades nacionales e internacionales que inspiran, marcan tendencia y
              dejan huella en el mundo del glamour.
            </p>
          </div>
        </section>

        {/* Grid */}
        <section className="mx-auto max-w-7xl px-4 py-20">
          {items.length === 0 ? (
            <p className="text-center font-serif-editorial text-xl text-muted-foreground py-20">
              Próximamente. Vuelve pronto.
            </p>
          ) : (
            <div className="grid gap-x-8 gap-y-16 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((p) => (
                <Link
                  key={p.slug}
                  to="/personalidades/$slug"
                  params={{ slug: p.slug }}
                  className="group flex flex-col"
                >
                  <div className="relative aspect-[3/4] overflow-hidden bg-muted">
                    <img
                      src={p.cover_image_url}
                      alt={p.name}
                      loading="lazy"
                      className="h-full w-full object-cover object-top transition-transform duration-[1.2s] group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent opacity-90" />
                    <div className="absolute inset-x-0 bottom-0 p-5 text-white">
                      {p.title && (
                        <span className="eyebrow !text-gold">{p.title}</span>
                      )}
                      <h3 className="mt-2 font-display text-2xl sm:text-3xl leading-tight group-hover:text-gold transition-colors">
                        {p.name}
                      </h3>
                    </div>
                  </div>
                  {p.subtitle && (
                    <p className="mt-4 font-serif-editorial text-base text-muted-foreground italic">
                      {p.subtitle}
                    </p>
                  )}
                </Link>
              ))}
            </div>
          )}
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
