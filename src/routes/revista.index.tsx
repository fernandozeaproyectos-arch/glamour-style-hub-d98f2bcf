import { createFileRoute } from "@tanstack/react-router";
import Flipbook from "@/components/v2/Flipbook";
import { getRevistaData } from "@/lib/v2/public.functions";
import { abs, SITE_NAME, pageSeo } from "@/lib/v2/seo";

export const Route = createFileRoute("/revista/")({
  loader: () => getRevistaData(),
  head: ({ loaderData }) =>
    pageSeo({
      title: `Revista digital de celebridades, moda y belleza — ${SITE_NAME}`,
      description:
        "Lee la edición quincenal de Glamour & Estilo: celebridades, moda, belleza y certámenes en revista digital y versión para imprimir.",
      path: "/revista",
      noindex: !loaderData?.magazine,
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
          Aún no hay suficientes noticias publicadas para armar el primer número. Vuelve cuando el
          portal acumule un par de días de ingesta.
        </p>
      </main>
    );
  }

  const cover = mag.pages[0];
  const periodLabel = cover?.kind === "cover" ? cover.periodLabel : "Edición quincenal";

  return (
    <main>
      <Flipbook pages={mag.pages} edition={mag.edition} periodLabel={periodLabel} />
    </main>
  );
}
