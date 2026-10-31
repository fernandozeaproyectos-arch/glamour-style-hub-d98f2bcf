import { createFileRoute, Link } from "@tanstack/react-router";
import EventCard from "@/components/v2/EventCard";
import { getAgendaPage } from "@/lib/v2/public.functions";
import { COUNTRY_NAMES } from "@/lib/v2/format";
import { LdJson, abs, collectionLd, SITE_NAME, pageSeo } from "@/lib/v2/seo";

const COUNTRIES = [
  { code: "MX", label: "México" },
  { code: "US", label: "Estados Unidos" },
  { code: "CO", label: "Colombia" },
  { code: "", label: "Internacional" },
];

export const Route = createFileRoute("/agenda/")({
  validateSearch: (search: Record<string, unknown>) => ({
    pais: typeof search.pais === "string" && /^[A-Z]{2}$/.test(search.pais) ? search.pais : "",
  }),
  loaderDeps: ({ search }) => ({ pais: search.pais }),
  loader: ({ deps }) => getAgendaPage({ data: deps.pais || undefined }),
  head: ({ loaderData, match }) => {
    const country = match.loaderDeps.pais;
    const label = COUNTRY_NAMES[country] || country;
    return pageSeo({
      title: `Agenda de eventos${label ? ` en ${label}` : ""}: conciertos y certámenes — ${SITE_NAME}`,
      description: `Consulta próximos conciertos, galas, certámenes y eventos${label ? ` en ${label}` : " en México y el mundo"}, con fechas, recintos y enlaces oficiales.`,
      path: country ? `/agenda?pais=${country}` : "/agenda",
      noindex: !loaderData?.events.length,
    });
  },
  component: AgendaPage,
});

function AgendaPage() {
  const { events } = Route.useLoaderData();
  const { pais } = Route.useSearch();
  const country = pais && pais !== "" ? pais : undefined;

  const agendaLd = collectionLd(
    "Agenda de eventos del glamour",
    "/agenda",
    events.map((e) => ({ name: e.title, url: abs(`/agenda/${e.slug}`) })),
  );

  return (
    <main className="mx-auto w-[93%] max-w-[1240px] pt-12 pb-20">
      <LdJson data={agendaLd} />
      <nav className="text-[11px] tracking-[0.2em] uppercase text-faint mb-7">
        <Link to="/" className="hover:text-gold">
          Portada
        </Link>
        <span className="mx-2 text-gold/50">◆</span>
        <span className="text-gold">Agenda de eventos</span>
      </nav>

      <h1 className="serif font-semibold text-[clamp(34px,5vw,56px)] leading-none">
        Agenda: lo que <i className="italic text-gold">viene</i>
      </h1>
      <p className="text-muted mt-4 max-w-[60ch] text-[15px] leading-relaxed">
        Galas, pasarelas, certámenes, cumbres de belleza y eventos VIP. Próximos eventos ordenados
        por fecha.
      </p>
      <div className="gold-line my-8" />

      <div className="flex flex-wrap gap-2.5 mb-9">
        {COUNTRIES.map((c) => {
          const active = (c.code ?? "") === (pais ?? "");
          return (
            <Link
              key={c.code || "int"}
              to="/agenda"
              search={{ pais: c.code }}
              className={
                active
                  ? "bg-[linear-gradient(100deg,#f6e9b6,#ecc95f_40%,#c79a2a_70%,#efdc9e)] text-[#151004] font-extrabold text-[12px] tracking-[0.1em] uppercase px-4 py-2 rounded-full"
                  : "border border-line-gold text-gold-hi text-[12px] tracking-[0.1em] uppercase px-4 py-2 rounded-full hover:bg-gold/10 transition"
              }
            >
              {c.label}
            </Link>
          );
        })}
      </div>

      {events.length === 0 ? (
        <p className="text-muted py-14 text-center">
          No hay eventos anunciados para este filtro. Vuelve pronto.
        </p>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {events.map((ev) => (
            <EventCard key={ev.id} ev={ev} />
          ))}
        </div>
      )}

      <p className="text-center text-faint text-[11px] tracking-[0.2em] uppercase mt-14">
        {events.length} evento{events.length === 1 ? "" : "s"} · fechas confirmadas por los
        organizadores{country ? ` · ${COUNTRY_NAMES[country]}` : ""}
      </p>
    </main>
  );
}
