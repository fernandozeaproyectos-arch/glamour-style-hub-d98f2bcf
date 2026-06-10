import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { Search as SearchIcon } from "lucide-react";
import { searchArticles } from "@/lib/articles.functions";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ArticleCard, type ArticleCardData } from "@/components/ArticleCard";



export const Route = createFileRoute("/buscar")({
  validateSearch: (search: Record<string, unknown>) => ({
    q: typeof search.q === "string" ? search.q.slice(0, 100) : "",
  }),
  head: ({ match }) => {
    const q = (match.search as { q?: string })?.q ?? "";
    const title = q ? `Resultados para "${q}" · Glamour & Estilo` : "Buscar · Glamour & Estilo";
    return {
      meta: [
        { title },
        { name: "description", content: "Busca artículos de moda, belleza, celebridades, glamour y turismo en Glamour & Estilo." },
        { name: "robots", content: "noindex" },
      ],
    };
  },
  component: SearchPage,
});


function SearchPage() {
  const { q } = Route.useSearch();
  const navigate = useNavigate({ from: "/buscar" });
  const [value, setValue] = useState(q);

  useEffect(() => setValue(q), [q]);

  const { data, isFetching } = useQuery({
    queryKey: ["search", q],
    queryFn: () => searchArticles({ data: { q } }),
    enabled: q.trim().length > 0,
  });

  const results = (data?.results ?? []) as ArticleCardData[];

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = value.trim();
    navigate({ search: { q: trimmed } });
  };

  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <main className="flex-1">
        <section className="bg-ink text-primary-foreground py-16 sm:py-20">
          <div className="mx-auto max-w-3xl px-4 text-center">
            <span className="eyebrow !text-gold">Glamour & Estilo</span>
            <h1 className="mt-3 font-display text-4xl sm:text-6xl text-gold">Buscar</h1>
            <div className="divider-gold mt-6 max-w-xs mx-auto" />
            <form onSubmit={onSubmit} className="mt-10 relative">
              <SearchIcon
                size={20}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-white/60 pointer-events-none"
              />
              <input
                type="search"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder="¿Qué buscas? Ej: tendencias 2026, perfumes…"
                autoFocus
                maxLength={100}
                className="w-full bg-white/5 border border-white/20 focus:border-gold outline-none text-white placeholder:text-white/40 pl-12 pr-32 py-4 text-lg font-serif-editorial"
              />
              <button
                type="submit"
                className="absolute right-2 top-1/2 -translate-y-1/2 px-6 py-2 bg-gold text-ink text-xs uppercase tracking-widest font-semibold hover:bg-gold-deep hover:text-white transition-colors"
              >
                Buscar
              </button>
            </form>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-16">
          {!q.trim() ? (
            <p className="text-center font-serif-editorial text-xl text-muted-foreground py-12">
              Escribe una palabra clave para comenzar.
            </p>
          ) : isFetching ? (
            <p className="text-center font-serif-editorial text-xl text-muted-foreground py-12">
              Buscando…
            </p>
          ) : results.length === 0 ? (
            <div className="text-center py-12">
              <p className="font-serif-editorial text-2xl text-foreground">
                Sin resultados para <span className="italic text-gold-deep">“{q}”</span>
              </p>
              <p className="mt-3 text-muted-foreground">
                Prueba con otras palabras o explora las categorías del menú.
              </p>
            </div>
          ) : (
            <>
              <div className="mb-10 border-b border-border pb-5">
                <span className="eyebrow">Resultados</span>
                <h2 className="mt-2 font-display text-3xl sm:text-4xl text-gold-deep">
                  {results.length} {results.length === 1 ? "artículo" : "artículos"} para “{q}”
                </h2>
              </div>
              <div className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
                {results.map((a) => (
                  <ArticleCard key={a.slug} article={a} />
                ))}
              </div>
            </>
          )}
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
