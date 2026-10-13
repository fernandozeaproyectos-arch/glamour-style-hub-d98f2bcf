import { createFileRoute } from "@tanstack/react-router";
import { searchAgenda } from "@/lib/agenda/functions";
import { agendaFilters } from "@/lib/agenda/query";
import { AgendaBrowser } from "@/components/agenda/AgendaBrowser";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
export const Route = createFileRoute("/agenda/")({
  validateSearch: (s) => agendaFilters.parse(s),
  loaderDeps: ({ search }) => search,
  loader: ({ deps }) => searchAgenda({ data: deps }),
  head: ({ match }) => ({
    meta: [
      { title: "Agenda de Espectáculos · Glamour & Estilo" },
      {
        name: "description",
        content:
          "Conciertos, festivales, teatro y espectáculos en México, Estados Unidos y Latinoamérica. Fechas, recintos y boletos oficiales.",
      },
      {
        name: "robots",
        content:
          Object.keys(match.search).some((k) => !["page", "view"].includes(k)) ||
          match.search.page > 0 ||
          match.search.view === "calendar"
            ? "noindex,follow"
            : "index,follow",
      },
    ],
    links: [{ rel: "canonical", href: "https://glamouryestilo.com/agenda" }],
  }),
  errorComponent: () => (
    <>
      <SiteHeader />
      <main className="max-w-5xl mx-auto p-12">
        <h1 className="font-display text-4xl">Agenda de Espectáculos</h1>
        <p className="mt-5">
          La agenda no está disponible temporalmente. Vuelve a consultar más tarde.
        </p>
      </main>
      <SiteFooter />
    </>
  ),
  component: Page,
});
function Page() {
  const data = Route.useLoaderData();
  const filters = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <>
      <SiteHeader />
      <main className="max-w-7xl mx-auto px-5 py-14">
        <p className="eyebrow">México · Estados Unidos · Latinoamérica</p>
        <h1 className="font-display text-5xl mt-4">Agenda de Espectáculos</h1>
        <p className="mt-5 text-muted-foreground">
          Descubre conciertos, festivales, teatro y experiencias. Consulta fechas, recintos y
          boletos en fuentes oficiales.
        </p>
        <AgendaBrowser
          data={data}
          filters={filters}
          onChange={(patch) => navigate({ search: { ...filters, ...patch } })}
        />
      </main>
      <SiteFooter />
    </>
  );
}
