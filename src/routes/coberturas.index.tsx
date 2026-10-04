import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { getTopicsIndex } from "@/lib/topics.functions";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { getRenderableArticleImage } from "@/lib/article-images";

const topicsQuery = queryOptions({
  queryKey: ["topics-index"],
  queryFn: () => getTopicsIndex(),
});

const TITLE = "Coberturas · Glamour & Estilo";
const DESCRIPTION =
  "Historias, protagonistas y seguimiento especial de los certámenes, realities, pasarelas y acontecimientos que generan conversación en México y el mundo latino.";
const URL = "https://glamouryestilo.com/coberturas";
const FALLBACK = "/og-default.jpg";

const FEATURED = ["miss-universo", "la-casa-de-los-famosos", "mexicana-universal"];
const REST = [
  "reina-hispanoamericana",
  "miss-mundo",
  "miss-internacional",
  "realities",
  "modelos-latinas",
  "alfombra-roja",
];

export const Route = createFileRoute("/coberturas/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:url", content: URL },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: TITLE },
      { name: "twitter:description", content: DESCRIPTION },
    ],
    links: [{ rel: "canonical", href: URL }],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(topicsQuery),
  component: CoverageIndex,
});

type Row = Awaited<ReturnType<typeof getTopicsIndex>>[number];

function pickImage(row: Row) {
  const withCover = row.latest.find((a) => a.cover_image_url);
  return withCover ? getRenderableArticleImage(withCover) : FALLBACK;
}

function CoverageCard({ row, large = false }: { row: Row; large?: boolean }) {
  const latest = row.latest[0];
  return (
    <Link
      to="/coberturas/$topic"
      params={{ topic: row.topic.slug }}
      className="group block min-w-0"
    >
      <div className="aspect-[4/3] overflow-hidden bg-secondary">
        <img
          src={pickImage(row)}
          alt={row.topic.name}
          loading="lazy"
          onError={(e) => {
            if (!e.currentTarget.src.endsWith(FALLBACK)) e.currentTarget.src = FALLBACK;
          }}
          className="h-full w-full object-cover object-top transition-transform duration-700 group-hover:scale-[1.03]"
        />
      </div>
      <h3 className={`mt-4 font-display leading-tight group-hover:text-gold-deep transition-colors ${large ? "text-3xl" : "text-2xl"}`}>
        {row.topic.name}
      </h3>
      <p className="mt-2 text-sm text-muted-foreground line-clamp-2">{row.topic.description}</p>
      {latest && (
        <p className="mt-3 text-sm font-medium line-clamp-2">
          <span className="vogue-meta mr-2">Lo más reciente</span>
          {latest.title}
        </p>
      )}
      <span className="mt-4 inline-block text-[11px] uppercase tracking-[0.24em] font-semibold border-b border-current pb-0.5 group-hover:text-gold-deep transition-colors">
        Ver cobertura
      </span>
    </Link>
  );
}

function CoverageIndex() {
  const { data } = useSuspenseQuery(topicsQuery);
  const bySlug = new Map(data.map((r) => [r.topic.slug, r]));
  const featured = FEATURED.map((s) => bySlug.get(s)).filter((r): r is Row => !!r);
  const rest = REST.map((s) => bySlug.get(s)).filter((r): r is Row => !!r);

  return (
    <div className="min-h-screen bg-ivory overflow-x-hidden">
      <SiteHeader />
      <main className="mx-auto max-w-[1400px] px-5 sm:px-8 py-12 md:py-16">
        <header className="mb-12 border-b border-border pb-8">
          <p className="mb-3 text-xs uppercase tracking-[0.35em] text-muted-foreground">Coberturas</p>
          <h1 className="font-display text-4xl leading-tight md:text-6xl">Coberturas</h1>
          <p className="mt-4 max-w-2xl text-muted-foreground">{DESCRIPTION}</p>
        </header>

        <section className="mb-16">
          <h2 className="eyebrow mb-6">Coberturas destacadas</h2>
          <div className="grid gap-x-7 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((r) => (
              <CoverageCard key={r.topic.slug} row={r} large />
            ))}
          </div>
        </section>

        <section>
          <h2 className="eyebrow mb-6">Todas las coberturas</h2>
          <div className="grid gap-x-7 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {rest.map((r) => (
              <CoverageCard key={r.topic.slug} row={r} />
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
