import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { getEditionBySlug } from "@/lib/magazine.functions";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { listPublishedEditions } from "@/lib/magazine.functions";
import { formatPublishDate, formatRangeLabel, type MagazineEdition } from "@/lib/magazine";
import { BookOpen, ArrowUpRight, Download, Loader2 } from "lucide-react";

/** Descarga el PDF de una edición sin salir del kiosco. */
function DownloadPdfButton({ slug, className = "" }: { slug: string; className?: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async (e) => {
        e.preventDefault();
        e.stopPropagation();
        setBusy(true);
        try {
          const data = await getEditionBySlug({ data: { slug } });
          if (!data) throw new Error("missing");
          const { downloadEditionPdf } = await import("@/lib/magazine-pdf");
          await downloadEditionPdf(data.edition, data.articles, data.ads);
        } catch {
          toast.error("No se pudo generar el PDF");
        } finally {
          setBusy(false);
        }
      }}
      className={`inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-xs font-semibold text-ink hover:border-brand-deep/50 hover:bg-paper transition disabled:opacity-60 ${className}`}
    >
      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
      Descargar PDF
    </button>
  );
}

export const Route = createFileRoute("/revista/")({
  head: () => ({
    meta: [
      { title: "Revista Digital Quincenal · Sinergia Empresarial" },
      {
        name: "description",
        content:
          "Cada 1 y 16 de mes publicamos una revista digital en formato flipbook con lo más relevante de los negocios en México.",
      },
      { property: "og:title", content: "Revista Digital Quincenal · Sinergia Empresarial" },
      {
        property: "og:description",
        content: "Hojea nuestra revista digital quincenal de negocios y emprendimiento.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:url", content: "https://sinergiaempresarial.mx/revista" },
    ],
    links: [{ rel: "canonical", href: "https://sinergiaempresarial.mx/revista" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Periodical",
          name: "Revista Digital Quincenal · Sinergia Empresarial",
          url: "https://sinergiaempresarial.mx/revista",
          issn: undefined,
          publisher: { "@type": "Organization", name: "Sinergia Empresarial en Acción" },
        }),
      },
    ],
  }),
  loader: () => listPublishedEditions(),
  errorComponent: () => <Shell><p className="text-muted-foreground">No se pudo cargar el kiosco.</p></Shell>,
  notFoundComponent: () => <Shell><p className="text-muted-foreground">Sin ediciones.</p></Shell>,
  component: RevistaIndex,
});

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-paper">
      <SiteHeader />
      <main className="flex-1 container-page py-14">{children}</main>
      <SiteFooter />
    </div>
  );
}

function RevistaIndex() {
  const editions = Route.useLoaderData() as MagazineEdition[];
  const [latest, ...rest] = editions;

  return (
    <Shell>
      <div className="max-w-3xl">
        <span className="eyebrow">Revista digital</span>
        <h1 className="mt-3 headline text-4xl md:text-5xl text-ink">
          Nuestra edición quincenal, para hojear
        </h1>
        <p className="mt-4 text-muted-foreground leading-relaxed">
          Cada día 1 y 16 reunimos lo más relevante publicado en los últimos quince días en una
          revista digital con efecto de pasar páginas, lista para leer o descargar en PDF.
        </p>
      </div>

      {editions.length === 0 && (
        <div className="mt-12 rounded-2xl border border-dashed border-border bg-white p-12 text-center">
          <BookOpen className="mx-auto h-8 w-8 text-brand-deep" />
          <p className="mt-3 font-semibold text-ink">Aún no hay ediciones publicadas</p>
          <p className="mt-1 text-sm text-muted-foreground">
            La primera edición se publicará en el próximo corte quincenal.
          </p>
        </div>
      )}

      {latest && (
        <Link
          to="/revista/$slug"
          params={{ slug: latest.slug }}
          className="group mt-12 grid md:grid-cols-2 gap-8 items-center rounded-3xl border border-border bg-white p-6 md:p-8 hover:border-brand-deep/40 hover:shadow-[0_30px_70px_-45px_rgba(13,29,69,0.5)] transition"
        >
          <div className="relative overflow-hidden rounded-2xl bg-ink aspect-[3/4]">
            {latest.cover_image_url && (
              <img
                src={latest.cover_image_url}
                alt={latest.title}
                className="h-full w-full object-cover opacity-70 transition duration-700 group-hover:scale-105"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/60 to-transparent" />
            <div className="absolute inset-0 p-6 flex flex-col justify-end">
              <p className="font-mono text-[0.6rem] uppercase tracking-[0.24em] text-brand">
                Edición {latest.edition_number}
              </p>
              <h2 className="mt-2 font-display text-2xl font-semibold text-white leading-tight">
                {latest.cover_theme || latest.title}
              </h2>
            </div>
          </div>
          <div>
            <span className="eyebrow">Última edición</span>
            <h3 className="mt-3 headline text-3xl text-ink group-hover:text-brand-deep">
              {latest.title}
            </h3>
            <p className="mt-3 font-mono text-[0.7rem] uppercase tracking-[0.16em] text-muted-foreground">
              {formatRangeLabel(latest.range_start, latest.range_end)}
            </p>
            <p className="mt-1 font-mono text-[0.7rem] uppercase tracking-[0.16em] text-muted-foreground">
              Publicada el {formatPublishDate(latest.publish_date)}
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-white">
                Hojear revista <ArrowUpRight className="h-4 w-4" />
              </span>
              <DownloadPdfButton slug={latest.slug} className="px-5 py-3 text-sm" />
            </div>
          </div>
        </Link>
      )}

      {rest.length > 0 && (
        <>
          <h2 className="mt-16 headline text-2xl text-ink">Ediciones anteriores</h2>
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {rest.map((e) => (
              <Link
                key={e.id}
                to="/revista/$slug"
                params={{ slug: e.slug }}
                className="group rounded-2xl border border-border bg-white overflow-hidden hover:border-brand-deep/40 transition"
              >
                <div className="relative aspect-[3/4] bg-ink overflow-hidden">
                  {e.cover_image_url && (
                    <img
                      src={e.cover_image_url}
                      alt={e.title}
                      className="h-full w-full object-cover opacity-75 transition duration-700 group-hover:scale-105"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-ink/90 to-transparent" />
                  <p className="absolute bottom-4 left-4 right-4 font-display text-sm font-semibold text-white leading-snug">
                    {e.cover_theme || e.title}
                  </p>
                </div>
                <div className="p-4">
                  <p className="font-mono text-[0.6rem] uppercase tracking-[0.16em] text-brand-deep">
                    Edición {e.edition_number}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {formatRangeLabel(e.range_start, e.range_end)}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Publicada el {formatPublishDate(e.publish_date)}
                  </p>
                  <DownloadPdfButton slug={e.slug} className="mt-3" />
                </div>
              </Link>
            ))}
          </div>
        </>
      )}
    </Shell>
  );
}
