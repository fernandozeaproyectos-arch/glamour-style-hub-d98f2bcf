import { createFileRoute, Link } from '@tanstack/react-router';
import MagSheet from '@/components/v2/MagSheet';
import PrintTrigger from '@/components/v2/PrintTrigger';
import { getRevistaData } from '@/lib/v2/public.functions';
import { SITE_NAME } from '@/lib/v2/seo';

export const Route = createFileRoute('/revista/imprimir')({
  loader: () => getRevistaData(),
  head: () => ({
    meta: [
      { title: `Revista — versión PDF — ${SITE_NAME}` },
      /* La hoja de impresión es un duplicado de la revista: fuera del índice. */
      { name: 'robots', content: 'noindex, follow' },
    ],
  }),
  component: RevistaImprimirPage,
});

/* Versión imprimible: cada página es un pliego A4 one-after-another;
   el cuadro de impresión se abre solo → «Guardar como PDF». */
function RevistaImprimirPage() {
  const { magazine: mag } = Route.useLoaderData();

  if (!mag) {
    return (
      <main className="mx-auto max-w-[720px] px-4 py-24 text-center">
        <p className="text-muted">Todavía no hay ningún número disponible.</p>
        <Link to="/revista" className="text-gold underline mt-4 inline-block">Volver a la revista</Link>
      </main>
    );
  }

  return (
    <div className="print-paper">
      <PrintTrigger />

      {/* Barra de control (no se imprime) */}
      <div className="no-print max-w-[794px] mx-auto px-4 py-4 flex items-center gap-3">
        <Link to="/revista" className="text-[11px] uppercase tracking-[0.1em] text-muted border border-line rounded-full px-3.5 py-2 hover:text-cream transition">
          ← Volver al flipbook
        </Link>
        <span className="text-[11px] text-muted">
          En el cuadro de diálogo elige <strong className="text-cream">«Guardar como PDF»</strong>.
        </span>
      </div>

      {/* Pliegos */}
      <div className="pb-10">
        {mag.pages.map((p, i) => (
          <div key={i} className="hoja-print mx-auto my-6 shadow-[0_14px_50px_rgba(0,0,0,0.5)]">
            <MagSheet page={p} variant="print" folio={i + 1} />
          </div>
        ))}
      </div>

      <style>{`
        .hoja-print {
          width: 794px;   /* A4 96dpi */
          height: 1123px;
          position: relative;
          overflow: hidden;
          background: #f7f2e6;
        }
        @media print {
          body { background: #fff !important; }
          .hoja-print {
            margin: 0 !important;
            box-shadow: none !important;
            break-after: page;
            page-break-after: always;
            width: 100%;
            height: auto;
            aspect-ratio: 794 / 1123;
          }
          .no-print { display: none !important; }
        }
        @page { size: A4; margin: 0; }
      `}</style>
    </div>
  );
}
