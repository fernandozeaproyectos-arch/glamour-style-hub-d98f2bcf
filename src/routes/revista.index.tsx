import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { getEditionBySlug, listPublishedEditions } from "@/lib/magazine.functions";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { formatPublishDate, formatRangeLabel, type MagazineEdition } from "@/lib/magazine";
import { BookOpen, ArrowUpRight, Download, Loader2 } from "lucide-react";

const SITE = "https://glamouryestilo.com";
const OG_IMAGE =
  "https://storage.googleapis.com/gpt-engineer-file-uploads/b3Z8moyjIvOo6jtHPVmhPjrJ5sm1/social-images/social-1779997664077-WhatsApp_Image_2026-05-27_at_12.48.08_AM.webp";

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
      className={`inline-flex items-center gap-2 rounded-full border border-gold/60 px-4 py-2 text-[0.68rem] font-semibold uppercase tracking-[0.2em] text-gold-deep transition hover:border-gold hover:bg-cream disabled:opacity-60 ${className}`}
    >
      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
      Descargar PDF
    </button>
  );
}

export const Route = createFileRoute("/revista/")({
  head: () => ({
    meta: [
      { title: "Revista Digital · Glamour & Estilo" },
      {
        name: "description",
        content:
          "Cada quincena publicamos una revista digital en formato flipbook con lo mejor de moda, belleza, certámenes y estilo de vida de Latinoamérica.",
      },
      { property: "og:title", content: "Revista Digital · Glamour & Estilo" },
      {
        property: "og:description",
        content: "Hojea la revista digital de moda, belleza y certámenes de Glamour & Estilo.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${SITE}/revista` },
      { property: "og:image", content: OG_IMAGE },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: OG_IMAGE },
    ],
    links: [{ rel: "canonical", href: `${SITE}/revista` }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Periodical",
          name: "Revista Digital Glamour & Estilo",
          url: `${SITE}/revista`,
          inLanguage: "es",
          publisher: {
            "@type": "Organization",
            name: "Glamour & Estilo",
            alternateName: "Glamour y Estilo",
            url: SITE,
          },
        }),
      },
    ],
  }),
  loader: () => listPublishedEditions(),
  errorComponent: () => (
    <Shell>
      <Empty text="No se pudo cargar el kiosco editorial." />
    </Shell>
  ),
  notFoundComponent: () => (
    <Shell>
      <Empty text="Todavía no hay ediciones publicadas." />
    </Shell>
  ),
  component: RevistaIndex,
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
    </div>
  );
}

function RevistaIndex() {
  const editions = Route.useLoaderData() as MagazineEdition[];
  const [latest, ...rest] = editions;

  return (
    <Shell>
      {/* Cabecera editorial */}
      <section className="bg-ink text-ivory">
        <div className="mx-auto max-w-[1400px] px-5 sm:px-8 py-16 md:py-20">
          <span className="eyebrow text-gold">Revista digital</span>
          <h1 className="mt-5 font-display text-4xl md:text-6xl leading-[1.05] text-ivory max-w-[22ch]">
            La edición que se hojea, <em className="italic text-gold-bright">página a página</em>
          </h1>
          <p className="mt-6 max-w-[62ch] text-[15px] leading-relaxed text-ivory/70">
            Cada quincena reunimos lo mejor de moda, belleza, certámenes y estilo de vida en una
            publicación con efecto de pasar páginas, lista para leer en pantalla o descargar en PDF.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-[1400px] px-5 sm:px-8 py-14 md:py-20">
        {editions.length === 0 && (
          <div className="rounded-none border border-gold/40 bg-cream p-14 text-center">
            <BookOpen className="mx-auto h-8 w-8 text-gold" />
            <p className="mt-4 font-display text-2xl text-ink">Aún no hay ediciones publicadas</p>
            <p className="mt-2 text-sm text-muted-foreground">
              La primera edición aparecerá en el próximo corte quincenal.
            </p>
          </div>
        )}

        {latest && (
          <>
            <div className="vogue-rule" />
            <div className="mb-8 flex items-end justify-between gap-6">
              <h2 className="vogue-section-title">Última edición</h2>
              <span className="vogue-meta">Edición {latest.edition_number}</span>
            </div>

            <Link
              to="/revista/$slug"
              params={{ slug: latest.slug }}
              className="group grid gap-10 md:grid-cols-[minmax(0,0.85fr)_minmax(0,1fr)] md:items-center"
            >
              <div className="relative aspect-[3/4] overflow-hidden bg-ink shadow-[0_40px_80px_-30px_rgba(9,9,9,0.35)]">
                {latest.cover_image_url && (
                  <img
                    src={latest.cover_image_url}
                    alt={latest.title}
                    className="h-full w-full object-cover opacity-85 transition duration-[1.4s] group-hover:scale-[1.05]"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/45 to-transparent" />
                <div className="absolute inset-0 flex flex-col justify-between p-7">
                  <div className="flex items-center justify-between">
                    <span className="font-sans text-[0.6rem] font-semibold uppercase tracking-[0.3em] text-gold">
                      Glamour &amp; Estilo
                    </span>
                    <span className="font-mono text-[0.6rem] uppercase tracking-[0.2em] text-ivory/70">
                      N.º {latest.edition_number}
                    </span>
                  </div>
                  <div>
                    <div className="h-px w-16 bg-gold" />
                    <h3 className="mt-4 font-display text-2xl leading-tight text-ivory md:text-3xl">
                      {latest.cover_headline || latest.cover_theme || latest.title}
                    </h3>
                  </div>
                </div>
              </div>

              <div>
                <p className="vogue-meta">{formatRangeLabel(latest.range_start, latest.range_end)}</p>
                <h3 className="mt-4 font-display text-3xl leading-tight text-ink transition group-hover:text-gold-deep md:text-[42px]">
                  {latest.title}
                </h3>
                <p className="mt-4 font-display text-[17px] italic leading-snug text-muted-foreground">
                  Publicada el {formatPublishDate(latest.publish_date)}.
                </p>
                <div className="mt-9 flex flex-wrap items-center gap-4">
                  <span className="btn-solid">
                    Hojear la revista <ArrowUpRight className="h-4 w-4" />
                  </span>
                  <DownloadPdfButton slug={latest.slug} />
                </div>
              </div>
            </Link>
          </>
        )}

        {rest.length > 0 && (
          <section className="mt-20">
            <div className="vogue-rule" />
            <div className="mb-8 flex items-end justify-between gap-6">
              <h2 className="vogue-section-title">Hemeroteca</h2>
              <span className="vogue-meta">{rest.length} ediciones</span>
            </div>
            <div className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
              {rest.map((e) => (
                <div key={e.id} className="group">
                  <Link to="/revista/$slug" params={{ slug: e.slug }} className="block">
                    <div className="relative aspect-[3/4] overflow-hidden bg-ink">
                      {e.cover_image_url && (
                        <img
                          src={e.cover_image_url}
                          alt={e.title}
                          loading="lazy"
                          className="h-full w-full object-cover opacity-85 transition duration-[1.2s] group-hover:scale-[1.05]"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/40 to-transparent" />
                      <div className="absolute inset-x-5 bottom-5">
                        <div className="h-px w-10 bg-gold" />
                        <p className="mt-3 font-display text-base leading-snug text-ivory">
                          {e.cover_headline || e.cover_theme || e.title}
                        </p>
                      </div>
                    </div>
                    <p className="vogue-eyebrow mt-4 block">Edición {e.edition_number}</p>
                    <p className="vogue-meta mt-2">{formatRangeLabel(e.range_start, e.range_end)}</p>
                  </Link>
                  <DownloadPdfButton slug={e.slug} className="mt-4" />
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </Shell>
  );
}
