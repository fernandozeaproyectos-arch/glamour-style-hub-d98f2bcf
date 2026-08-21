import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { getPersonalityBySlug } from "@/lib/personalities.functions";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { absoluteRouteUrl, articleShareImageUrl } from "@/lib/seo";
import { NewsletterPremium } from "@/components/NewsletterPremium";


const personalityQuery = (slug: string) =>
  queryOptions({
    queryKey: ["personality", slug],
    queryFn: () => getPersonalityBySlug({ data: { slug } }),
  });

export const Route = createFileRoute("/personalidades/$slug")({
  head: ({ loaderData }) => {
    const p = (loaderData as { personality?: { slug: string; name: string; title: string | null; short_bio: string | null; cover_image_url: string; origin?: string | null; instagram_handle?: string | null } } | undefined)?.personality;
    if (!p) return { meta: [{ title: "Personalidad · Glamour & Estilo" }] };
    const title = `${p.name} · ${p.title ?? "Personalidades"} · Glamour & Estilo`;
    const desc = p.short_bio ?? `${p.name}, una de las personalidades destacadas en Glamour & Estilo.`;
    const image = articleShareImageUrl(p.slug);
    const canonicalUrl = absoluteRouteUrl(`/personalidades/${p.slug}`);
    return {
      meta: [
        { title },
        { name: "description", content: desc },
        { property: "og:title", content: title },
        { property: "og:description", content: desc },
        { property: "og:url", content: canonicalUrl },
        { property: "og:site_name", content: "Glamour & Estilo" },
        { property: "og:type", content: "profile" },
        { property: "og:image", content: image },
        { property: "og:image:secure_url", content: image },
        { property: "og:image:type", content: "image/jpeg" },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        { property: "og:image:alt", content: p.name },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: desc },
        { name: "twitter:image", content: image },
        { name: "twitter:image:alt", content: p.name },
      ],
      links: [{ rel: "canonical", href: canonicalUrl }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "ProfilePage",
            name: title,
            url: canonicalUrl,
            inLanguage: "es",
            mainEntity: {
              "@type": "Person",
              name: p.name,
              jobTitle: p.title ?? "Personalidad",
              description: desc,
              image,
              nationality: p.origin || undefined,
              sameAs: p.instagram_handle ? [`https://www.instagram.com/${p.instagram_handle.replace(/^@/, "")}/`] : undefined,
            },
          }),
        },
      ],
    };
  },
  loader: async ({ context, params }) => {
    const data = await context.queryClient.ensureQueryData(personalityQuery(params.slug));
    if (!data.personality) throw notFound();
    return data;
  },
  component: PersonalityPage,
});

function PersonalityPage() {
  const { slug } = Route.useParams();
  const { data } = useSuspenseQuery(personalityQuery(slug));
  const p = data.personality!;
  const paragraphs = (p.bio_paragraphs as string[]) ?? [];
  const gallery = (p.gallery_image_urls as string[]) ?? [];
  const others = data.others;

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <main className="flex-1">
        {/* HERO */}
        <section className="relative bg-ink text-primary-foreground">
          <div className="grid lg:grid-cols-2">
            <div className="relative aspect-[3/4] lg:aspect-auto lg:min-h-[720px] overflow-hidden">
              <img
                src={p.cover_image_url}
                alt={p.name}
                className="absolute inset-0 h-full w-full object-cover object-top"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent lg:hidden" />
            </div>
            <div className="relative flex items-center justify-center px-6 sm:px-12 lg:px-16 py-16 lg:py-24 text-center">
              {/* Soft gold radial glow */}
              <div className="absolute inset-0 opacity-25 bg-[radial-gradient(ellipse_at_center,var(--gold)_0%,transparent_55%)]" />
              <div className="absolute top-6 left-6">
                <Link
                  to="/personalidades"
                  className="eyebrow !text-gold hover:opacity-80"
                >
                  ← Personalidades
                </Link>
              </div>

              <div className="relative w-full max-w-xl flex flex-col items-center">
                {/* Personalidades badge */}
                <div className="inline-flex items-center justify-center px-8 py-3 border border-gold/70 rounded-full relative">
                  <span
                    aria-hidden
                    className="absolute inset-0 rounded-full shadow-[0_0_25px_-5px_var(--gold)] opacity-60"
                  />
                  <span className="relative font-display tracking-[0.35em] text-gold text-sm sm:text-base">
                    PERSONALIDADES
                  </span>
                </div>

                {/* Title (golden italic) */}
                {p.title && (
                  <p className="mt-10 font-serif-editorial italic text-gold text-xl sm:text-2xl drop-shadow-[0_0_12px_rgba(201,168,76,0.35)]">
                    {p.title}
                  </p>
                )}

                {/* Name */}
                <h1 className="mt-4 font-serif-editorial text-5xl sm:text-6xl lg:text-7xl leading-[1.02] text-white drop-shadow-[0_0_25px_rgba(201,168,76,0.25)]">
                  {p.name}
                </h1>

                {/* Gold divider with glow */}
                <div className="mt-8 w-56 h-px bg-gradient-to-r from-transparent via-gold to-transparent shadow-[0_0_18px_2px_rgba(201,168,76,0.6)]" />

                {/* Subtitle */}
                {p.subtitle && (
                  <p className="mt-8 font-serif-editorial text-lg sm:text-2xl text-white/85">
                    {p.subtitle}
                  </p>
                )}

                {/* Bottom divider */}
                <div className="mt-10 w-40 h-px bg-gradient-to-r from-transparent via-gold/70 to-transparent" />

              </div>
            </div>
          </div>
        </section>

        {/* BIO */}
        <section className="mx-auto max-w-3xl px-4 py-20">
          <span className="eyebrow">Su historia</span>
          <h2 className="mt-3 font-display text-4xl sm:text-5xl">Conoce a {p.name.split(" ")[0]}</h2>
          <div className="divider-gold mt-6 w-24" />
          <div className="article-prose mt-10">
            {paragraphs.map((para, i) => (
              <p key={i}>{para}</p>
            ))}
          </div>

          {p.quote && (
            <blockquote className="mt-14 relative border-l-2 border-gold pl-6 sm:pl-10 py-2">
              <span
                aria-hidden
                className="absolute -left-2 -top-6 font-display text-7xl text-gold/50 leading-none"
              >
                “
              </span>
              <p className="font-serif-editorial italic text-2xl sm:text-3xl leading-relaxed text-foreground">
                {p.quote}
              </p>
              <footer className="mt-4 eyebrow">— {p.name}</footer>
            </blockquote>
          )}
        </section>

        {/* GALLERY */}
        {gallery.length > 0 && (
          <section className="bg-secondary py-20">
            <div className="mx-auto max-w-7xl px-4">
              <div className="text-center mb-14">
                <span className="eyebrow">Galería</span>
                <h2 className="mt-2 font-display text-4xl sm:text-5xl">Editorial</h2>
                <div className="divider-gold mt-6 max-w-xs mx-auto" />
              </div>
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {gallery.map((src, i) => (
                  <div
                    key={i}
                    className={`overflow-hidden bg-muted ${i === 0 ? "sm:col-span-2 lg:col-span-1" : ""}`}
                  >
                    <img
                      src={src}
                      alt={`${p.name} — imagen ${i + 1}`}
                      loading="lazy"
                      className="h-full w-full object-cover aspect-[3/4] hover:scale-105 transition-transform duration-700"
                    />
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* NOTAS RELACIONADAS: refuerza búsquedas por nombre propio */}
        {(data.news?.length ?? 0) > 0 && (
          <section className="mx-auto max-w-7xl px-4 py-20">
            <div className="mb-10 border-b border-border pb-5">
              <span className="eyebrow">En la cobertura</span>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl">
                Noticias sobre {p.name}
              </h2>
            </div>
            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {data.news.map((n) => (
                <li key={n.slug} className="border-t border-border pt-4">
                  <Link
                    to="/articulo/$slug"
                    params={{ slug: n.slug }}
                    className="font-display text-lg leading-snug transition-colors hover:text-gold"
                  >
                    {n.title}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}


        {/* OTHERS */}
        {others.length > 0 && (
          <section className="mx-auto max-w-7xl px-4 py-20">
            <div className="flex items-end justify-between mb-10 border-b border-border pb-5">
              <div>
                <span className="eyebrow">También en personalidades</span>
                <h2 className="mt-2 font-display text-3xl sm:text-4xl">Otras figuras</h2>
              </div>
              <Link
                to="/personalidades"
                className="text-xs uppercase tracking-widest text-foreground/70 hover:text-gold-deep"
              >
                Ver todas
              </Link>
            </div>
            <div className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {others.map((o) => (
                <Link
                  key={o.slug}
                  to="/personalidades/$slug"
                  params={{ slug: o.slug }}
                  className="group"
                >
                  <div className="aspect-[3/4] overflow-hidden bg-muted">
                    <img
                      src={o.cover_image_url}
                      alt={o.name}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                  </div>
                  <div className="pt-4">
                    {o.title && <span className="eyebrow">{o.title}</span>}
                    <h3 className="mt-1 font-display text-2xl group-hover:text-gold-deep">
                      {o.name}
                    </h3>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>
      <NewsletterPremium source="personalidad" />
      <SiteFooter />

    </div>
  );
}
