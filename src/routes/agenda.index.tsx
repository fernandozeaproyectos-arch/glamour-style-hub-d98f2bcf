import { createFileRoute, Link } from "@tanstack/react-router";
import regions from "@/lib/v2/agenda/regions.json";
import EventCard from "@/components/v2/EventCard";
import { getAgendaPage } from "@/lib/v2/public.functions";
import { COUNTRY_NAMES } from "@/lib/v2/format";
import { LdJson, abs, collectionLd, SITE_NAME, pageSeo } from "@/lib/v2/seo";

function agendaPath(country?: string, city?: string): string {
  const q = new URLSearchParams();
  if (country) q.set("pais", country);
  if (city) q.set("ciudad", city);
  return "/agenda" + (q.size ? "?" + q.toString() : "");
}
const COUNTRIES = [
  { code: "MX", label: "México" },
  { code: "US", label: "Estados Unidos" },
  { code: "CO", label: "Colombia" },
  { code: "", label: "Internacional" },
];

export const Route = createFileRoute("/agenda/")({
  validateSearch: (search: Record<string, unknown>): { pais: string; ciudad?: string } => ({
    pais: typeof search.pais === "string" && /^[A-Z]{2}$/.test(search.pais) ? search.pais : "",
    ciudad:
      typeof search.ciudad === "string" && search.ciudad.trim()
        ? search.ciudad.trim().slice(0, 120)
        : undefined,
  }),
  loaderDeps: ({ search }) => ({ pais: search.pais, ciudad: search.ciudad }),
  loader: ({ deps }) =>
    getAgendaPage({ data: { country: deps.pais || undefined, city: deps.ciudad } }),
  head: ({ loaderData, match }) => {
    const country = match.loaderDeps.pais;
    const city = match.loaderDeps.ciudad;
    const label = city || COUNTRY_NAMES[country] || country;
    return pageSeo({
      title: `Agenda de eventos${label ? ` en ${label}` : ""}: conciertos y certámenes — ${SITE_NAME}`,
      description: `Consulta próximos conciertos, galas, certámenes y eventos${label ? ` en ${label}` : " en México y el mundo"}, con fechas, recintos y enlaces oficiales.`,
      path: agendaPath(country, city),
      noindex: !loaderData?.events.length,
    });
  },
  component: AgendaPage,
});

function AgendaPage() {
  const { events } = Route.useLoaderData();
  const { pais, ciudad } = Route.useSearch();
  const country = pais && pais !== "" ? pais : undefined;

  const agendaLd = collectionLd(
    "Agenda de eventos del glamour",
    agendaPath(pais, ciudad),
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

      <form action="/agenda" method="get" className="flex flex-wrap gap-3 mb-8">
        <label className="text-sm text-muted">
          País
          <select
            name="pais"
            defaultValue={pais}
            className="block mt-1 bg-card border border-line rounded-lg px-3 py-2 text-cream"
          >
            <option value="">Todos los países</option>
            {Object.entries(COUNTRY_NAMES)
              .sort((a, b) => a[1].localeCompare(b[1], "es"))
              .map(([code, name]) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
          </select>
        </label>
        <label className="text-sm text-muted">
          Ciudad
          <input
            name="ciudad"
            defaultValue={ciudad || ""}
            list="agenda-cities"
            placeholder="Todas las ciudades"
            className="block mt-1 bg-card border border-line rounded-lg px-3 py-2 text-cream"
          />
          <datalist id="agenda-cities">
            {regions
              .filter((r) => !pais || r.country === pais)
              .map((r) => (
                <option key={r.country + r.city} value={r.city} />
              ))}
          </datalist>
        </label>
        <button
          type="submit"
          className="self-end rounded-lg px-5 py-2 border border-line-gold text-gold"
        >
          Buscar eventos
        </button>
      </form>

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
