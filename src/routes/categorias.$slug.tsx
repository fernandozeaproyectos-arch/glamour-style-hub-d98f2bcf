import { createFileRoute, Link, notFound } from '@tanstack/react-router';
import NewsCard from '@/components/v2/NewsCard';
import { getCategoryPage } from '@/lib/v2/public.functions';
import { getLayoutData } from '@/lib/v2/public.functions';
import { categoryColor } from '@/lib/v2/format';
import { LdJson, abs, collectionLd, keywordsDeTitular, SITE_NAME } from '@/lib/v2/seo';

export const Route = createFileRoute('/categorias/$slug')({
  loader: async ({ params }) => {
    const data = await getCategoryPage({ data: params.slug });
    if (!data) throw notFound();
    const { categories } = await getLayoutData();
    return { ...data, categories };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [{ title: 'Categoría' }] };
    const { category: cat, articles } = loaderData;
    const sample = articles.slice(0, 6).map((a) => a.title).join(' · ');
    const description = `Últimas noticias de ${cat.name.toLowerCase()} en Glamour & Estilo${sample ? `: ${sample}` : ''}`.slice(0, 300);
    return {
      meta: [
        { title: `${cat.name}: noticias, tendencias y eventos — ${SITE_NAME}` },
        { name: 'description', content: description },
        { name: 'keywords', content: keywordsDeTitular(sample, cat.name).join(', ') },
        { property: 'og:title', content: `${cat.name} — ${SITE_NAME}` },
        { property: 'og:description', content: description },
        { property: 'og:url', content: abs(`/categorias/${cat.slug}`) },
        { property: 'og:type', content: 'website' },
      ],
      links: [{ rel: 'canonical', href: abs(`/categorias/${cat.slug}`) }],
    };
  },
  component: CategoryPage,
});

function CategoryPage() {
  const { category: cat, articles, categories } = Route.useLoaderData();
  const color = categoryColor(cat.slug);

  return (
    <main className="mx-auto w-[93%] max-w-[1240px] pt-12 pb-20">
      <LdJson data={collectionLd(cat.name, `/categorias/${cat.slug}`, articles.slice(0, 30).map((a) => ({ name: a.title, url: abs(`/noticias/${a.slug}`) })))} />
      <nav className="text-[11px] tracking-[0.2em] uppercase text-faint mb-7">
        <Link to="/" className="hover:text-gold">Portada</Link>
        <span className="mx-2 text-gold/50">◆</span>
        <span className="text-gold">{cat.name}</span>
      </nav>

      <span className="text-[11px] tracking-[0.26em] uppercase font-bold" style={{ color }}>
        <span className="inline-block w-1.5 h-1.5 rotate-45 mr-2" style={{ background: color }} />
        Sección
      </span>
      <h1 className="serif font-semibold text-[clamp(34px,5vw,56px)] leading-none mt-3">{cat.name}</h1>
      <div className="gold-line my-8" />

      {articles.length === 0 ? (
        <p className="text-muted py-14 text-center">Todavía no hay noticias en esta sección.</p>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5" data-reveal>
          {articles.map((a, i) => (
            <div key={a.id} data-reveal style={{ '--reveal-delay': `${(i % 3) * 90}ms` } as React.CSSProperties}>
              <NewsCard article={a} categoryName={cat.name} categoryColor={color} />
            </div>
          ))}
        </div>
      )}

      <div className="mt-14 flex flex-wrap gap-3 justify-center">
        {categories.filter((c) => c.id !== cat.id).map((c) => (
          <Link key={c.id} to="/categorias/$slug" params={{ slug: c.slug }} className="border border-line text-muted text-[12px] tracking-[0.12em] uppercase px-4 py-2 rounded-full hover:border-line-gold hover:text-gold-hi transition">
            {c.name} →
          </Link>
        ))}
      </div>
    </main>
  );
}
