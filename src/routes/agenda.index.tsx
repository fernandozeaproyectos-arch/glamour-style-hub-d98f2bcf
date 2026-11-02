import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import regions from "@/lib/v2/agenda/regions.json";
import inventory from "@/lib/v2/agenda/venue-inventory.json";
import EventCard from "@/components/v2/EventCard";
import { getAgendaPage } from "@/lib/v2/public.functions";
import { COUNTRY_NAMES } from "@/lib/v2/format";
import { LdJson, abs, collectionLd, SITE_NAME, pageSeo } from "@/lib/v2/seo";
import { metroCity } from "@/lib/v2/agenda/location";
import { norm } from "@/lib/v2/agenda/catalog";

function agendaPath(country?: string, city?: string, venue?: string, page = 1): string {
  const q = new URLSearchParams();
  if (country) q.set("pais", country);
  if (city) q.set("ciudad", city);
  if (venue) q.set("recinto", venue);
  if (page > 1) q.set("pagina", String(page));
  return "/agenda" + (q.size ? "?" + q.toString() : "");
}
const COUNTRIES = [
  { code: "MX", label: "México" },
  { code: "US", label: "Estados Unidos" },
  { code: "CO", label: "Colombia" },
  { code: "", label: "Internacional" },
];

export const Route = createFileRoute("/agenda/")({
  validateSearch: (
    search: Record<string, unknown>,
  ): { pais: string; ciudad?: string; recinto?: string; zona?: "global"; pagina?: number } => ({
    pais: typeof search.pais === "string" && /^[A-Z]{2}$/.test(search.pais) ? search.pais : "",
    ciudad:
      typeof search.ciudad === "string" && search.ciudad.trim()
        ? search.ciudad.trim().slice(0, 120)
        : undefined,
    recinto:
      typeof search.recinto === "string"
        ? search.recinto.trim().slice(0, 240) || undefined
        : undefined,
    zona: search.zona === "global" ? "global" : undefined,
    pagina:
      Number.isSafeInteger(Number(search.pagina)) && Number(search.pagina) > 1
        ? Math.min(Number(search.pagina), 10000)
        : undefined,
  }),
  loaderDeps: ({ search }) => search,
  loader: ({ deps }) =>
    getAgendaPage({
      data: {
        country: deps.pais || undefined,
        city: deps.ciudad,
        venue: deps.recinto,
        global: deps.zona === "global",
        page: deps.pagina,
      },
    }),
  head: ({ loaderData, match }) => {
    const country = match.loaderDeps.pais;
    const city = match.loaderDeps.ciudad;
    const label = city || COUNTRY_NAMES[country] || country;
    return pageSeo({
      title: `Agenda de eventos${label ? ` en ${label}` : ""}: conciertos y certámenes — ${SITE_NAME}`,
      description: `Consulta próximos conciertos, galas, certámenes y eventos${label ? ` en ${label}` : " en México y el mundo"}, con fechas, recintos y enlaces oficiales.`,
      path: agendaPath(country, city, match.loaderDeps.recinto, match.loaderDeps.pagina),
      noindex: !loaderData?.events.length,
    });
  },
  component: AgendaPage,
});

function AgendaPage() {
  const { events, area, automatic, hasMore, page, filterArea } = Route.useLoaderData();
  const { pais, ciudad, recinto, zona } = Route.useSearch();
  const [filterCountry, setFilterCountry] = useState(pais);
  const [filterCity, setFilterCity] = useState(ciudad || "");
  useEffect(() => {
    setFilterCountry(pais);
    setFilterCity(ciudad || "");
  }, [pais, ciudad]);
  const country = pais && pais !== "" ? pais : undefined;

  const agendaLd = collectionLd(
    "Agenda de eventos del glamour",
    agendaPath(pais, ciudad, recinto, page),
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
        Conciertos, teatro, festivales, galas y certámenes en América. Encuentra tu próximo evento
        por país, ciudad y recinto.
      </p>
      {automatic && area && (
        <p className="mt-3 text-sm text-gold" role="status">
          Primero los eventos de {area.city || COUNTRY_NAMES[area.country] || area.country}.
          Ubicación aproximada; puedes cambiarla con los filtros.
        </p>
      )}
      <div className="gold-line my-8" />

      <div className="flex flex-wrap gap-2.5 mb-9">
        <Link
          to="/agenda"
          search={{ pais: "" }}
          className="border border-line-gold text-gold-hi text-[12px] tracking-[0.1em] uppercase px-4 py-2 rounded-full hover:bg-gold/10"
        >
          Cerca de ti
        </Link>
        {COUNTRIES.map((c) => {
          const active = c.code
            ? c.code === pais
            : zona === "global" && !pais && !ciudad && !recinto;
          return (
            <Link
              key={c.code || "int"}
              to="/agenda"
              search={{ pais: c.code, ...(c.code ? {} : { zona: "global" as const }) }}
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
        <input type="hidden" name="zona" value="global" />
        <label className="text-sm text-muted">
          País
          <select
            name="pais"
            value={filterCountry}
            onChange={(e) => {
              setFilterCountry(e.target.value);
              setFilterCity("");
            }}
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
          Ciudad o zona
          <input
            name="ciudad"
            value={filterCity}
            onChange={(e) => setFilterCity(e.target.value)}
            list="agenda-cities"
            placeholder="Todas las ciudades"
            className="block mt-1 bg-card border border-line rounded-lg px-3 py-2 text-cream"
          />
          <datalist id="agenda-cities">
            {regions
              .filter((r) => !filterCountry || r.country === filterCountry)
              .map((r) => (
                <option key={r.country + r.city} value={r.city} />
              ))}
          </datalist>
        </label>
        <label className="text-sm text-muted">
          Recinto
          <input
            name="recinto"
            defaultValue={recinto || ""}
            list="agenda-venues"
            placeholder="Todos los recintos"
            className="block mt-1 bg-card border border-line rounded-lg px-3 py-2 text-cream"
          />
          <datalist id="agenda-venues">
            {inventory
              .filter(
                (r) =>
                  (!filterCountry || r.country === filterCountry) &&
                  (!filterCity ||
                    norm(metroCity(r.country, r.city)) === norm(metroCity(r.country, filterCity))),
              )
              .flatMap((r) =>
                r.venues.map((v) => <option key={r.country + r.city + v.name} value={v.name} />),
              )}
          </datalist>
        </label>
        <button
          type="submit"
          className="self-end rounded-lg px-5 py-2 border border-line-gold text-gold"
        >
          Buscar eventos
        </button>
      </form>

      {!automatic && filterArea?.cities && filterArea.cities.length > 1 && (
        <p className="text-muted text-sm mb-6" role="status">
          Zona de {ciudad}, {COUNTRY_NAMES[filterArea.country || ""] || filterArea.country}: incluye{" "}
          {filterArea.cities.join(", ")}. Cada evento conserva la ciudad de su recinto.
        </p>
      )}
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
      {(hasMore || page > 1) && (
        <nav aria-label="Páginas de eventos" className="flex justify-center gap-6 mt-10">
          {page > 1 && (
            <Link
              to="/agenda"
              search={{ pais, ciudad, recinto, zona: "global", pagina: page - 1 }}
              className="text-gold"
            >
              ← Anteriores
            </Link>
          )}
          {hasMore && (
            <Link
              to="/agenda"
              search={{ pais, ciudad, recinto, zona: "global", pagina: automatic ? 1 : page + 1 }}
              className="text-gold"
            >
              {automatic ? "Ver toda la agenda →" : "Siguientes →"}
            </Link>
          )}
        </nav>
      )}

      <p className="text-center text-faint text-[11px] tracking-[0.2em] uppercase mt-14">
        {events.length} evento{events.length === 1 ? "" : "s"} · fechas confirmadas por los
        organizadores{country ? ` · ${COUNTRY_NAMES[country]}` : ""}
      </p>
    </main>
  );
}
