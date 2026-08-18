import { createFileRoute, notFound, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { getTopic } from "@/lib/topics.functions";
import { findTopic } from "@/data/topics";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { VogueCard } from "@/components/VogueSection";
import { getRenderableArticleImage } from "@/lib/article-images";

const topicQuery = (topic: string) =>
  queryOptions({
    queryKey: ["topic", topic],
    queryFn: () => getTopic({ data: { topic } }),
  });

export const Route = createFileRoute("/temas/$topic")({
  head: ({ params }) => {
    const topic = findTopic(params.topic);
    const title = `${topic?.name ?? "Tema"} · Glamour & Estilo`;
    const description =
      topic?.description ?? "Cobertura editorial de Glamour & Estilo.";
    const url = `https://glamouryestilo.com/temas/${params.topic}`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: url },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name: title,
            description,
            url,
            inLanguage: "es",
            isPartOf: {
              "@type": "WebSite",
              name: "Glamour & Estilo",
              url: "https://glamouryestilo.com",
            },
          }),
        },
      ],
    };
  },
  loader: async ({ context, params }) => {
    const data = await context.queryClient.ensureQueryData(topicQuery(params.topic));
    if (!data.topic) throw notFound();
    return data;
  },
  component: TopicPage,
});

function TopicPage() {
  const { topic, articles, personalities } = useSuspenseQuery(
    topicQuery(Route.useParams().topic),
  ).data;
  if (!topic) return null;

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 py-12 md:py-16">
        <nav className="mb-6 text-xs uppercase tracking-[0.3em] text-muted-foreground">
          <Link to="/temas" className="transition-colors hover:text-primary">
            Temas
          </Link>
        </nav>
        <header className="mb-12 border-b border-border pb-8">
          <h1 className="font-serif text-4xl leading-tight md:text-5xl">{topic.name}</h1>
          <p className="mt-4 max-w-3xl text-muted-foreground">{topic.intro}</p>
        </header>

        {personalities.length > 0 && (
          <section className="mb-14">
            <h2 className="eyebrow">Protagonistas</h2>
            <div className="mt-5 grid gap-6 sm:grid-cols-3 lg:grid-cols-4">
              {personalities.map((p) => (
                <Link
                  key={p.slug}
                  to="/personalidades/$slug"
                  params={{ slug: p.slug }}
                  className="group block"
                >
                  {p.cover_image_url && (
                    <div className="aspect-[3/4] overflow-hidden bg-secondary">
                      <img
                        src={p.cover_image_url}
                        alt={p.name}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>
                  )}
                  <p className="mt-3 font-display text-lg">{p.name}</p>
                  {p.title && (
                    <p className="text-xs uppercase tracking-widest text-muted-foreground">
                      {p.title}
                    </p>
                  )}
                </Link>
              ))}
            </div>
          </section>
        )}

        {articles.length === 0 ? (
          <p className="text-muted-foreground">
            Todavía no hay notas publicadas en este tema. Vuelve pronto.
          </p>
        ) : (
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-3">
            {articles.map((a) => (
              <VogueCard
                key={a.slug}
                article={{ ...a, cover_image_url: getRenderableArticleImage(a) }}
              />
            ))}
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}

      <SiteFooter />
    </div>
  );
}
