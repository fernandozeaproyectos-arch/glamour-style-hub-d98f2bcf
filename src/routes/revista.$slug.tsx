import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useState } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { getEditionBySlug } from "@/lib/magazine.functions";
import { formatRangeLabel, type MagazineArticle, type MagazineEdition } from "@/lib/magazine";
import type { MagazineAd } from "@/lib/magazine-ads";
import { Download, Loader2, BookOpen, ChevronLeft, ChevronRight, Share2 } from "lucide-react";
import { toast } from "sonner";

const SITE = "https://glamouryestilo.com";
const Flipbook = lazy(() => import("@/components/MagazineFlipbook"));

export const Route = createFileRoute("/revista/$slug")({
  loader: async ({ params }) => {
    const data = await getEditionBySlug({ data: { slug: params.slug } });
    if (!data) throw notFound();
    return data;
  },
  head: ({ loaderData }) => {
    if (!loaderData) {
      return { meta: [{ title: "Edición no disponible" }, { name: "robots", content: "noindex" }] };
    }
    const { edition } = loaderData;
    const title = `${edition.title} · Revista Glamour & Estilo`;
    const description = `Edición ${edition.edition_number} de la revista digital de moda, belleza y certámenes: ${formatRangeLabel(edition.range_start, edition.range_end)}.`;
    const url = `${SITE}/revista/${edition.slug}`;
    const meta: Array<Record<string, string>> = [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "article" },
      { property: "og:url", content: url },
      { name: "twitter:card", content: "summary_large_image" },
    ];
    // Siempre a través del normalizador same-origin: WhatsApp descarta WebP,
    // PNG pesados y proporciones verticales.
    const heroImage = `${SITE}/api/public/og/${encodeURIComponent(edition.slug)}.jpg`;
    meta.push({ property: "og:image", content: heroImage });
    meta.push({ property: "og:image:secure_url", content: heroImage });
    meta.push({ property: "og:image:type", content: "image/jpeg" });
    meta.push({ property: "og:image:width", content: "1200" });
    meta.push({ property: "og:image:height", content: "630" });
    meta.push({ name: "twitter:image", content: heroImage });
    return {
      meta,
      links: [{ rel: "canonical", href: url }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "PublicationIssue",
            issueNumber: edition.edition_number,
            name: edition.title,
            datePublished: edition.publish_date,
            inLanguage: "es",
            url,
            image: heroImage ?? undefined,
            isPartOf: {
              "@type": "Periodical",
              name: "Revista Glamour & Estilo",
              publisher: { "@type": "Organization", name: "Glamour & Estilo", url: SITE },
            },
            hasPart: loaderData.articles.slice(0, 12).map((a) => ({
              "@type": "Article",
              headline: a.title,
              url: `${SITE}/articulo/${a.slug}`,
              image: a.image ?? undefined,
              author: { "@type": "Person", name: a.author },
              datePublished: a.date,
            })),
          }),
        },
      ],
    };
  },
  errorComponent: () => (
    <Shell>
      <Empty text="No se pudo cargar esta edición." />
    </Shell>
  ),
  notFoundComponent: () => (
    <Shell>
      <Empty text="Esta edición no existe o aún no se publica." />
    </Shell>
  ),
  component: RevistaViewer,
});

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-ivory">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="mx-auto max-w-[1400px] px-5 sm:px-8 py-24 text-center">
      <BookOpen className="mx-auto h-8 w-8 text-gold" />
      <p className="mt-4 font-display text-xl italic text-muted-foreground">{text}</p>
      <Link to="/revista" className="btn-solid mt-8">
        Ver todas las ediciones
      </Link>
    </div>
  );
}

function RevistaViewer() {
  const { edition, articles, ads, prev, next } = Route.useLoaderData() as {
    edition: MagazineEdition;
    articles: MagazineArticle[];
    ads?: MagazineAd[];
    prev?: { slug: string; title: string } | null;
    next?: { slug: string; title: string } | null;
  };
  const [mounted, setMounted] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => setMounted(true), []);

  const downloadPdf = async () => {
    setDownloading(true);
    try {
      const { downloadEditionPdf } = await import("@/lib/magazine-pdf");
      await downloadEditionPdf(edition, articles, ads);
    } catch {
      toast.error("No se pudo generar el PDF");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Shell>
      {/* Cabecera de edición */}
      <section className="bg-ink text-ivory">
        <div className="mx-auto flex max-w-[1400px] flex-col justify-between gap-8 px-5 py-12 sm:px-8 md:flex-row md:items-end md:py-14">
          <div>
            <span className="eyebrow text-gold">
              Revista quincenal · Edición {edition.edition_number}
            </span>
            <h1 className="mt-4 max-w-[26ch] font-display text-3xl leading-[1.08] text-ivory md:text-5xl">
              {edition.title}
            </h1>
            <p className="mt-4 font-mono text-[0.66rem] uppercase tracking-[0.2em] text-ivory/60">
              {formatRangeLabel(edition.range_start, edition.range_end)} · {articles.length} notas
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/revista"
              className="rounded-full border border-ivory/25 px-5 py-3 text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-ivory transition hover:border-gold hover:text-gold"
            >
              Otras ediciones
            </Link>
            <button
              type="button"
              onClick={async () => {
                const url = window.location.href;
                if (navigator.share) {
                  try {
                    await navigator.share({ title: edition.title, url });
                    return;
                  } catch {
                    /* cancelado */
                  }
                }
                await navigator.clipboard.writeText(url);
                toast.success("Enlace copiado");
              }}
              className="inline-flex items-center gap-2 rounded-full border border-ivory/25 px-5 py-3 text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-ivory transition hover:border-gold hover:text-gold"
            >
              <Share2 className="h-3.5 w-3.5" /> Compartir
            </button>
            <button
              type="button"
              onClick={downloadPdf}
              disabled={downloading}
              className="inline-flex items-center gap-2 rounded-full bg-gold px-5 py-3 text-[0.68rem] font-semibold uppercase tracking-[0.22em] text-ink transition hover:brightness-105 disabled:opacity-60"
            >
              {downloading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              Descargar PDF
            </button>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1400px] px-5 py-12 sm:px-8 md:py-16">
        {articles.length === 0 ? (
          <Empty text="Esta edición no tiene notas asignadas." />
        ) : !mounted ? (
          <div className="flex justify-center py-24">
            <Loader2 className="h-6 w-6 animate-spin text-gold" />
          </div>
        ) : (
          <Suspense
            fallback={
              <div className="flex justify-center py-24">
                <Loader2 className="h-6 w-6 animate-spin text-gold" />
              </div>
            }
          >
            <Flipbook edition={edition} articles={articles} ads={ads} />
          </Suspense>
        )}

        <p className="mt-10 text-center font-display text-[15px] italic text-muted-foreground">
          Arrastra la esquina de la página o usa las flechas para hojear la revista.
        </p>

        <nav className="mt-10 flex items-center justify-between gap-4 border-t border-gold/30 pt-6">
          {prev ? (
            <Link
              to="/revista/$slug"
              params={{ slug: prev.slug }}
              className="inline-flex items-center gap-2 text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-ink transition hover:text-gold-deep"
            >
              <ChevronLeft className="h-4 w-4" /> {prev.title}
            </Link>
          ) : (
            <span />
          )}
          {next ? (
            <Link
              to="/revista/$slug"
              params={{ slug: next.slug }}
              className="inline-flex items-center gap-2 text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-ink transition hover:text-gold-deep"
            >
              {next.title} <ChevronRight className="h-4 w-4" />
            </Link>
          ) : (
            <span />
          )}
        </nav>
      </div>
    </Shell>
  );
}
