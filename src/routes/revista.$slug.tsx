import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useState } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { getEditionBySlug } from "@/lib/magazine.functions";
import { formatRangeLabel, type MagazineArticle, type MagazineEdition } from "@/lib/magazine";
import type { MagazineAd } from "@/lib/magazine-ads";
import { Download, Loader2, BookOpen, ChevronLeft, ChevronRight, Share2 } from "lucide-react";
import { toast } from "sonner";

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
    const title = `${edition.title} · Revista Sinergia Empresarial`;
    const description = `Edición ${edition.edition_number} de la revista digital quincenal: ${formatRangeLabel(edition.range_start, edition.range_end)}.`;
    const meta: Array<Record<string, string>> = [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ];
    const url = `https://sinergiaempresarial.mx/revista/${edition.slug}`;
    meta.push({ property: "og:url", content: url });
    const heroImage =
      edition.cover_image_url ??
      loaderData.articles.find((a) => a.image?.startsWith("https://"))?.image ??
      null;
    if (heroImage?.startsWith("https://")) {
      meta.push({ property: "og:image", content: heroImage });
      meta.push({ name: "twitter:image", content: heroImage });
    }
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
            url,
            image: heroImage ?? undefined,
            isPartOf: {
              "@type": "Periodical",
              name: "Revista Sinergia Empresarial",
              publisher: { "@type": "Organization", name: "Sinergia Empresarial en Acción" },
            },
            hasPart: loaderData.articles.slice(0, 12).map((a) => ({
              "@type": "Article",
              headline: a.title,
              url: `https://sinergiaempresarial.mx/noticia/${a.slug}`,
              image: a.image ?? undefined,
              author: { "@type": "Person", name: a.author },
              datePublished: a.date,
            })),
          }),
        },
      ],
    };
  },
  errorComponent: () => <Shell><Empty text="No se pudo cargar esta edición." /></Shell>,
  notFoundComponent: () => <Shell><Empty text="Esta edición no existe o aún no se publica." /></Shell>,
  component: RevistaViewer,
});

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-paper">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="container-page py-24 text-center">
      <BookOpen className="mx-auto h-8 w-8 text-brand-deep" />
      <p className="mt-3 text-muted-foreground">{text}</p>
      <Link to="/revista" className="mt-6 inline-flex rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white">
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
      <section className="bg-ink text-white">
        <div className="container-page py-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <p className="font-mono text-[0.6rem] uppercase tracking-[0.24em] text-brand">
              Revista quincenal · Edición {edition.edition_number}
            </p>
            <h1 className="mt-2 font-display text-3xl md:text-4xl font-semibold text-white">
              {edition.title}
            </h1>
            <p className="mt-2 font-mono text-[0.68rem] uppercase tracking-[0.16em] text-white/60">
              {formatRangeLabel(edition.range_start, edition.range_end)} · {articles.length} notas
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Link
              to="/revista"
              className="rounded-full border border-white/20 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/10 transition"
            >
              Otras ediciones
            </Link>
            <button
              type="button"
              onClick={async () => {
                const url = window.location.href;
                if (navigator.share) {
                  try { await navigator.share({ title: edition.title, url }); return; } catch { /* cancelado */ }
                }
                await navigator.clipboard.writeText(url);
                toast.success("Enlace copiado");
              }}
              className="inline-flex items-center gap-2 rounded-full border border-white/20 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/10 transition"
            >
              <Share2 className="h-4 w-4" /> Compartir
            </button>
            <button
              type="button"
              onClick={downloadPdf}
              disabled={downloading}
              className="inline-flex items-center gap-2 rounded-full bg-brand px-5 py-2.5 text-sm font-bold text-ink hover:brightness-105 transition disabled:opacity-60"
            >
              {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              Descargar PDF
            </button>
          </div>
        </div>
      </section>

      <div className="container-page py-12">
        {articles.length === 0 ? (
          <Empty text="Esta edición no tiene notas asignadas." />
        ) : !mounted ? (
          <div className="flex justify-center py-24">
            <Loader2 className="h-6 w-6 animate-spin text-brand-deep" />
          </div>
        ) : (
          <Suspense
            fallback={
              <div className="flex justify-center py-24">
                <Loader2 className="h-6 w-6 animate-spin text-brand-deep" />
              </div>
            }
          >
            <Flipbook edition={edition} articles={articles} ads={ads} />
          </Suspense>
        )}
        <nav className="mt-10 flex items-center justify-between gap-4 border-t border-border pt-6">
          {prev ? (
            <Link
              to="/revista/$slug"
              params={{ slug: prev.slug }}
              className="inline-flex items-center gap-2 text-sm font-semibold text-ink hover:text-brand-deep transition"
            >
              <ChevronLeft className="h-4 w-4" /> {prev.title}
            </Link>
          ) : <span />}
          {next ? (
            <Link
              to="/revista/$slug"
              params={{ slug: next.slug }}
              className="inline-flex items-center gap-2 text-sm font-semibold text-ink hover:text-brand-deep transition"
            >
              {next.title} <ChevronRight className="h-4 w-4" />
            </Link>
          ) : <span />}
        </nav>

        <p className="mt-8 text-center text-xs text-muted-foreground">
          Arrastra la esquina de la página o usa las flechas para hojear la revista.
        </p>
      </div>
    </Shell>
  );
}
