import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import NewsCard from "@/components/v2/NewsCard";
import { getCategoryPage } from "@/lib/v2/public.functions";
import { getLayoutData } from "@/lib/v2/public.functions";
import { categoryColor } from "@/lib/v2/format";
import { LdJson, abs, collectionLd, pageSeo, SITE_NAME } from "@/lib/v2/seo";

export const Route = createFileRoute("/categorias/$slug")({
  validateSearch: (search: Record<string, unknown>): { pagina?: number } => {
    const n = Number(search.pagina);
    return Number.isSafeInteger(n) && n > 1 && n <= 100000 ? { pagina: n } : {};
  },
  loaderDeps: ({ search }) => ({ pagina: search.pagina || 1 }),
  loader: async ({ params, deps }) => {
    const data = await getCategoryPage({ data: { slug: params.slug, page: deps.pagina } });
    if (!data) throw notFound();
    const { categories } = await getLayoutData();
    return { ...data, categories };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [{ name: "robots", content: "noindex, follow" }] };
    const { category: cat, articles, page } = loaderData;
    return pageSeo({
      title: `${cat.name}: últimas noticias${page > 1 ? ` — página ${page}` : ""} — ${SITE_NAME}`,
      description: `Noticias de ${cat.name.toLowerCase()}, novedades y actualidad en Glamour & Estilo${page > 1 ? `. Página ${page}` : ""}.`,
      path: `/categorias/${cat.slug}${page > 1 ? `?pagina=${page}` : ""}`,
      noindex: !articles.length,
    });
  },
  component: CategoryPage,
});

function CategoryPage() {
  const { category: cat, articles, categories, page, hasMore } = Route.useLoaderData();
  const color = categoryColor(cat.slug);

  return (
    <main className="mx-auto w-[93%] max-w-[1240px] pt-12 pb-20">
      <LdJson
        data={collectionLd(
          cat.name,
          `/categorias/${cat.slug}${page > 1 ? `?pagina=${page}` : ""}`,
          articles.slice(0, 30).map((a) => ({ name: a.title, url: abs(`/noticias/${a.slug}`) })),
        )}
      />
      <nav className="text-[11px] tracking-[0.2em] uppercase text-faint mb-7">
        <Link to="/" className="hover:text-gold">
          Portada
        </Link>
        <span className="mx-2 text-gold/50">◆</span>
        <span className="text-gold">{cat.name}</span>
      </nav>

      <span className="text-[11px] tracking-[0.26em] uppercase font-bold" style={{ color }}>
        <span className="inline-block w-1.5 h-1.5 rotate-45 mr-2" style={{ background: color }} />
        Sección
      </span>
      <h1 className="serif font-semibold text-[clamp(34px,5vw,56px)] leading-none mt-3">
        {cat.name}
      </h1>
      <div className="gold-line my-8" />

      {articles.length === 0 ? (
        <p className="text-muted py-14 text-center">Todavía no hay noticias en esta sección.</p>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5" data-reveal>
          {articles.map((a, i) => (
            <div
              key={a.id}
              data-reveal
              style={{ "--reveal-delay": `${(i % 3) * 90}ms` } as React.CSSProperties}
            >
              <NewsCard article={a} categoryName={cat.name} categoryColor={color} />
            </div>
          ))}
        </div>
      )}

      <nav aria-label="Páginas de noticias" className="mt-10 flex justify-center gap-6 text-gold">
        {page > 1 && (
          <Link
            to="/categorias/$slug"
            params={{ slug: cat.slug }}
            search={page > 2 ? { pagina: page - 1 } : {}}
            rel="prev"
          >
            ← Anterior
          </Link>
        )}
        <span>Página {page}</span>
        {hasMore && (
          <Link
            to="/categorias/$slug"
            params={{ slug: cat.slug }}
            search={{ pagina: page + 1 }}
            rel="next"
          >
            Siguiente →
          </Link>
        )}
      </nav>

      <div className="mt-14 flex flex-wrap gap-3 justify-center">
        {categories
          .filter((c) => c.id !== cat.id)
          .map((c) => (
            <Link
              key={c.id}
              to="/categorias/$slug"
              params={{ slug: c.slug }}
              className="border border-line text-muted text-[12px] tracking-[0.12em] uppercase px-4 py-2 rounded-full hover:border-line-gold hover:text-gold-hi transition"
            >
              {c.name} →
            </Link>
          ))}
      </div>
    </main>
  );
}
