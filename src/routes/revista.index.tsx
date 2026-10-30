import { createFileRoute } from '@tanstack/react-router';
import Flipbook from '@/components/v2/Flipbook';
import { getRevistaData } from '@/lib/v2/public.functions';
import { abs, SITE_NAME } from '@/lib/v2/seo';

export const Route = createFileRoute('/revista/')({
  loader: () => getRevistaData(),
  head: () => ({
    meta: [
      { title: `Revista quincenal — edición en flipbook y PDF — ${SITE_NAME}` },
      {
        name: 'description',
        content:
          'La revista de Glamour & Estilo desplegable como flipbook: portadas de celebridades, certámenes de belleza, tips de belleza y moda de la quincena, con descarga en PDF.',
      },
      { property: 'og:title', content: `Revista Glamour & Estilo — edición quincenal` },
      { property: 'og:description', content: 'Edición quincenal en flipbook con descarga en PDF.' },
      { property: 'og:url', content: abs('/revista') },
      { property: 'og:type', content: 'website' },
    ],
    links: [{ rel: 'canonical', href: abs('/revista') }],
  }),
  component: RevistaPage,
});

function RevistaPage() {
  const { magazine: mag } = Route.useLoaderData();

  if (!mag) {
    return (
      <main className="mx-auto max-w-[1100px] px-4 py-24 text-center">
        <h1 className="gold-text font-serif text-4xl font-bold">La revista</h1>
        <p className="text-muted mt-4">
          Aún no hay suficientes noticias publicadas para armar el primer número.
          Vuelve cuando el portal acumule un par de días de ingesta.
        </p>
      </main>
    );
  }

  const cover = mag.pages[0];
  const periodLabel = cover?.kind === 'cover' ? cover.periodLabel : 'Edición quincenal';

  return (
    <main>
      <Flipbook pages={mag.pages} edition={mag.edition} periodLabel={periodLabel} />
    </main>
  );
}
