import { createFileRoute, notFound } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { getArticlesByCategory } from "@/lib/articles.functions";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ArticleCard, type ArticleCardData } from "@/components/ArticleCard";

const categoryQuery = (category: string) => queryOptions({
  queryKey: ["category", category],
  queryFn: () => getArticlesByCategory({ data: { category } }),
});

export const Route = createFileRoute("/$category")({
  head: ({ params }) => {
    const label = params.category.charAt(0).toUpperCase() + params.category.slice(1);
    return {
      meta: [
        { title: `${label} · Glamour & Estilo` },
        { name: "description", content: `Las últimas noticias y tendencias de ${label.toLowerCase()} en Glamour & Estilo.` },
        { property: "og:title", content: `${label} · Glamour & Estilo` },
      ],
      links: [{ rel: "canonical", href: `/${params.category}` }],
    };
  },
  loader: async ({ context, params }) => {
    const data = await context.queryClient.ensureQueryData(categoryQuery(params.category));
    if (!data.category) throw notFound();
    return data;
  },
  component: CategoryPage,
});

function CategoryPage() {
  const { category } = Route.useParams();
  const { data } = useSuspenseQuery(categoryQuery(category));
  const articles = data.articles as ArticleCardData[];

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <main className="flex-1">
        <section className="bg-ink text-primary-foreground py-20 text-center">
          <span className="eyebrow">Sección</span>
          <h1 className="mt-3 font-display text-5xl sm:text-7xl text-gold">{data.category?.name}</h1>
          {data.category?.description && (
            <p className="mt-4 font-serif-editorial text-xl text-white/70 max-w-2xl mx-auto px-4">
              {data.category.description}
            </p>
          )}
          <div className="divider-gold mt-10 max-w-xs mx-auto" />
        </section>

        <section className="mx-auto max-w-7xl px-4 py-20">
          {articles.length === 0 ? (
            <p className="text-center font-serif-editorial text-xl text-muted-foreground py-20">
              Aún no hay historias publicadas en esta sección. Vuelve pronto.
            </p>
          ) : (
            <div className="grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
              {articles.map((a) => <ArticleCard key={a.slug} article={a} />)}
            </div>
          )}
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
