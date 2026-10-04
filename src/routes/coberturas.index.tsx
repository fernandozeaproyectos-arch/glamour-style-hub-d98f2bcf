import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { getTopicsIndex } from "@/lib/topics.functions";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

const topicsQuery = queryOptions({
  queryKey: ["topics-index"],
  queryFn: () => getTopicsIndex(),
});

const TITLE = "Temas y certámenes · Glamour & Estilo";
const DESCRIPTION =
  "Guías permanentes de Miss Universo, Reina Hispanoamericana, Mexicana Universal, modelos latinas y alfombra roja.";
const URL = "https://glamouryestilo.com/temas";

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
  component: TopicsIndex,
});

function TopicsIndex() {
  const { data } = useSuspenseQuery(topicsQuery);

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 py-12 md:py-16">
        <header className="mb-12 border-b border-border pb-8">
          <p className="mb-3 text-xs uppercase tracking-[0.35em] text-muted-foreground">
            Coberturas permanentes
          </p>
          <h1 className="font-serif text-4xl leading-tight md:text-5xl">Temas y certámenes</h1>
          <p className="mt-4 max-w-2xl text-muted-foreground">{DESCRIPTION}</p>
        </header>

        <div className="grid gap-8 md:grid-cols-2">
          {data.map(({ topic, count, latest }) => (
            <article key={topic.slug} className="border-t border-border pt-6">
              <h2 className="font-serif text-2xl">
                <Link
                  to="/temas/$topic"
                  params={{ topic: topic.slug }}
                  className="transition-colors hover:text-primary"
                >
                  {topic.name}
                </Link>
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">{topic.description}</p>
              {count > 0 && (
                <ul className="mt-4 space-y-2">
                  {latest.map((a) => (
                    <li key={a.slug} className="text-sm">
                      <Link
                        to="/articulo/$slug"
                        params={{ slug: a.slug }}
                        className="transition-colors hover:text-primary"
                      >
                        {a.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
