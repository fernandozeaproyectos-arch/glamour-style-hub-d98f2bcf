import { createFileRoute, notFound, Link } from "@tanstack/react-router";
import { agendaEntity, searchAgenda } from "@/lib/agenda/functions";
import { AgendaBrowser } from "@/components/agenda/AgendaBrowser";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
export const Route = createFileRoute("/agenda/festival/$slug")({
  loader: async ({ params }) => {
    const entity = await agendaEntity({ data: { kind: "festival", slug: params.slug } });
    if (!entity) throw notFound();
    const filters = { ...entity.filters, page: 0, view: "list" as const };
    const data = await searchAgenda({ data: filters });
    return { entity, data, filters };
  },
  head: ({ loaderData, params }) => ({
    meta: [
      {
        title: `${loaderData?.entity.title ?? "Agenda"} · Eventos y espectáculos · Glamour & Estilo`,
      },
      { name: "description", content: loaderData?.entity.description.slice(0, 160) ?? "" },
      {
        name: "robots",
        content: loaderData?.data.items.length ? "index,follow" : "noindex,follow",
      },
    ],
    links: [
      { rel: "canonical", href: `https://glamouryestilo.com/agenda/festival/${params.slug}` },
    ],
  }),
  component: Page,
});
function Page() {
  const { entity, data, filters } = Route.useLoaderData();
  const navigate = Route.useNavigate();
  return (
    <>
      <SiteHeader />
      <main className="max-w-7xl mx-auto px-5 py-14">
        <Link to="/agenda" search={{ page: 0, view: "list" }} className="underline text-sm">
          Agenda de Espectáculos
        </Link>
        <h1 className="font-display text-5xl mt-8">{entity.title}</h1>
        <p className="mt-4">{entity.subtitle}</p>
        <p className="mt-4 text-muted-foreground">{entity.description}</p>
        <AgendaBrowser
          data={data}
          filters={filters}
          onChange={(patch) => navigate({ to: "/agenda", search: { ...filters, ...patch } })}
        />
      </main>
      <SiteFooter />
    </>
  );
}
