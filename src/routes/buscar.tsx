import { createFileRoute, Link } from "@tanstack/react-router";
import { Search } from "lucide-react";
import SearchForm from "@/components/v2/SearchForm";
import NewsCard from "@/components/v2/NewsCard";
import EventCard from "@/components/v2/EventCard";
import { getSearchPage } from "@/lib/v2/public.functions";
import { normalizeSearch } from "@/lib/v2/search";
import { pageSeo, SITE_NAME } from "@/lib/v2/seo";

export const Route = createFileRoute("/buscar")({
  validateSearch: normalizeSearch,
  loaderDeps: ({ search }) => search,
  loader: ({ deps }) => getSearchPage({ data: deps }),
  head: ({ match }) =>
    pageSeo({
      title: match.search.q
        ? `Buscar: ${match.search.q} — ${SITE_NAME}`
        : `Buscar noticias y eventos — ${SITE_NAME}`,
      description:
        "Encuentra noticias, artistas, conciertos, ciudades y recintos en Glamour & Estilo.",
      path: "/buscar",
      noindex: true,
    }),
  pendingComponent: () => (
    <main className="mx-auto w-[93%] max-w-[1240px] py-16" role="status">
      Buscando noticias y eventos…
    </main>
  ),
  errorComponent: ({ reset }) => (
    <main className="mx-auto w-[93%] max-w-[1240px] py-16">
      <h1 className="serif text-3xl">No pudimos cargar la búsqueda</h1>
      <p className="mt-4 text-muted">Intenta de nuevo en un momento.</p>
      <button
        onClick={reset}
        className="mt-5 rounded-full border border-line-gold px-5 py-3 text-gold"
      >
        Reintentar
      </button>
    </main>
  ),
  component: SearchPage,
});

function SearchPage() {
  const search = Route.useSearch();
  const { articles, events, categories, hasMore, valid } = Route.useLoaderData();
  const byId = new Map(categories.map((c) => [c.id, c]));
  const found = articles.length + events.length;
  return (
    <main className="mx-auto w-[93%] max-w-[1240px] pb-20 pt-10">
      <span className="tiny-caps text-gold">Explora Glamour & Estilo</span>
      <h1 className="serif mt-3 text-[clamp(32px,5vw,52px)] leading-tight">
        {search.q ? (
          <>
            Resultados para <span className="italic text-gold">«{search.q}»</span>
          </>
        ) : (
          "Encuentra tu próxima historia"
        )}
      </h1>
      <div className="mt-6 max-w-[680px]">
        <SearchForm defaultQuery={search.q} />
      </div>
      <nav aria-label="Tipo de resultado" className="mt-7 flex flex-wrap gap-3">
        {(
          [
            ["todo", "Todo"],
            ["noticias", "Noticias"],
            ["eventos", "Eventos"],
          ] as const
        ).map(([tipo, label]) => (
          <Link
            key={tipo}
            to="/buscar"
            search={{ q: search.q, tipo, pagina: 1 }}
            aria-current={search.tipo === tipo ? "page" : undefined}
            className={`rounded-full border px-5 py-2.5 text-sm transition-colors ${search.tipo === tipo ? "border-gold bg-gold text-ink font-bold" : "border-line text-muted hover:border-gold hover:text-gold-hi"}`}
          >
            {label}
          </Link>
        ))}
      </nav>
      {!valid ? (
        <p className="py-14 text-muted">
          Escribe al menos dos caracteres. Puedes buscar por noticia, artista, ciudad o recinto.
        </p>
      ) : found === 0 ? (
        <div className="py-14">
          <Search size={32} className="mb-4 text-gold" aria-hidden="true" />
          <h2 className="serif text-3xl">No encontramos resultados</h2>
          <p className="mt-3 text-muted">
            Prueba con otro nombre o menos palabras. La agenda muestra los próximos eventos.
          </p>
        </div>
      ) : (
        <>
          {articles.length > 0 && (
            <section aria-labelledby="search-news" className="mt-10">
              <h2 id="search-news" className="serif mb-5 text-3xl">
                Noticias
              </h2>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {articles.map((article) => {
                  const c = byId.get(article.category_id || "");
                  return (
                    <NewsCard
                      key={article.id}
                      article={article}
                      categoryName={c?.name || "Noticias"}
                      categoryColor={c?.color}
                    />
                  );
                })}
              </div>
            </section>
          )}
          {events.length > 0 && (
            <section aria-labelledby="search-events" className="mt-12">
              <h2 id="search-events" className="serif mb-5 text-3xl">
                Próximos eventos
              </h2>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {events.map((ev) => (
                  <EventCard key={ev.id} ev={ev} />
                ))}
              </div>
            </section>
          )}
        </>
      )}
      {valid && (search.pagina > 1 || hasMore) && (
        <nav
          aria-label="Páginas de resultados"
          className="mt-10 flex items-center justify-center gap-5 text-sm text-gold"
        >
          {search.pagina > 1 && (
            <Link to="/buscar" search={{ ...search, pagina: search.pagina - 1 }} rel="prev">
              ← Anterior
            </Link>
          )}
          <span className="text-muted">Página {search.pagina}</span>
          {hasMore && search.pagina < 1000 && (
            <Link to="/buscar" search={{ ...search, pagina: search.pagina + 1 }} rel="next">
              Siguiente →
            </Link>
          )}
        </nav>
      )}
    </main>
  );
}
