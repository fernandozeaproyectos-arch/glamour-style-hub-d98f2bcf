import { agendaDateWindow, localToday } from "@/lib/agenda/policy";
import { useMemo } from "react";
import { EventCard } from "./EventCard";
import type { City, Venue, EventBundle } from "@/lib/agenda/types";
import type { AgendaFilters } from "@/lib/agenda/query";
import { EVENT_LABELS } from "@/lib/agenda/types";
import { Link } from "@tanstack/react-router";
export function AgendaBrowser({
  data,
  filters,
  onChange,
}: {
  data: { items: EventBundle[]; cities: City[]; venues: Venue[] };
  filters: AgendaFilters;
  onChange: (patch: Partial<AgendaFilters>) => void;
}) {
  const countries = [
    ...new Map(data.cities.map((c) => [c.country_code, c.country_name])).entries(),
  ];
  const cities = data.cities.filter(
    (c) =>
      (!filters.country || c.country_code === filters.country) &&
      (!filters.region || c.region === filters.region),
  );
  const regions = [
    ...new Set(data.cities.filter((c) => c.country_code === filters.country).map((c) => c.region)),
  ];
  const zone = data.cities.find((c) => c.id === filters.city)?.time_zone ?? "America/Bogota";
  const month = (filters.from ?? localToday(zone)).slice(0, 7);
  const days = useMemo(() => {
    const [y, m] = month.split("-").map(Number);
    const first = new Date(Date.UTC(y, m - 1, 1));
    const n = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return { padding: (first.getUTCDay() + 6) % 7, n };
  }, [month]);
  const select = "border border-border rounded px-3 py-2 bg-background min-w-0 w-full";
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 my-8">
        <input
          aria-label="Buscar artista o espectáculo"
          placeholder="Artista, espectáculo, ciudad…"
          className={select}
          value={filters.q ?? ""}
          onChange={(e) => onChange({ q: e.target.value || undefined, page: 0 })}
        />
        <select
          aria-label="País"
          className={select}
          value={filters.country ?? ""}
          onChange={(e) =>
            onChange({
              country: e.target.value || undefined,
              region: undefined,
              city: undefined,
              venue: undefined,
              page: 0,
            })
          }
        >
          <option value="">Todos los países</option>
          {countries.map(([code, name]) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
        </select>
        <select
          aria-label="Estado o región"
          className={select}
          disabled={!filters.country}
          value={filters.region ?? ""}
          onChange={(e) =>
            onChange({ region: e.target.value || undefined, city: undefined, page: 0 })
          }
        >
          <option value="">Todos los estados / regiones</option>
          {regions.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
        <select
          aria-label="Ciudad"
          className={select}
          value={filters.city ?? ""}
          onChange={(e) =>
            onChange({ city: e.target.value || undefined, venue: undefined, page: 0 })
          }
        >
          <option value="">Todas las ciudades</option>
          {cities.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} · {c.country_code}
            </option>
          ))}
        </select>
        <select
          aria-label="Tipo de evento"
          className={select}
          value={filters.category ?? ""}
          onChange={(e) => onChange({ category: e.target.value || undefined, page: 0 })}
        >
          <option value="">Todos los espectáculos</option>
          {Object.entries(EVENT_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select
          aria-label="Recinto"
          className={select}
          value={filters.venue ?? ""}
          onChange={(e) => onChange({ venue: e.target.value || undefined, page: 0 })}
        >
          <option value="">Todos los recintos</option>
          {data.venues
            .filter((v) => !filters.city || v.city_id === filters.city)
            .map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
        </select>
        <label className="text-sm">
          Desde
          <input
            type="date"
            aria-label="Desde"
            className={select}
            value={filters.from ?? ""}
            onChange={(e) => onChange({ from: e.target.value || undefined, page: 0 })}
          />
        </label>
        <label className="text-sm">
          Hasta
          <input
            type="date"
            aria-label="Hasta"
            className={select}
            value={filters.to ?? ""}
            min={filters.from}
            onChange={(e) => onChange({ to: e.target.value || undefined, page: 0 })}
          />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-5 mb-8">
        <label>
          <input
            type="checkbox"
            checked={filters.free ?? false}
            onChange={(e) => onChange({ free: e.target.checked, page: 0 })}
          />{" "}
          Gratuitos
        </label>
        <label>
          <input
            type="checkbox"
            checked={filters.available ?? false}
            onChange={(e) => onChange({ available: e.target.checked, page: 0 })}
          />{" "}
          Boletos disponibles
        </label>
        {[7, 30].map((n) => (
          <button
            key={n}
            className="underline text-sm"
            onClick={() => {
              onChange({ ...agendaDateWindow(String(n) as "7" | "30", zone), page: 0 });
            }}
          >
            Próximos {n} días
          </button>
        ))}
        <button
          className="underline text-sm"
          onClick={() => {
            onChange({ ...agendaDateWindow("weekend", zone), page: 0 });
          }}
        >
          Este fin de semana
        </button>
        <button className="border rounded px-3 py-2" onClick={() => onChange({ view: "list" })}>
          Listado
        </button>
        <button
          className="border rounded px-3 py-2"
          onClick={() =>
            onChange({
              view: "calendar",
              from: `${month}-01`,
              to: `${month}-${String(days.n).padStart(2, "0")}`,
              page: 0,
            })
          }
        >
          Calendario
        </button>
      </div>
      {!data.items.length ? (
        <div className="border rounded p-10 text-center">
          <h2 className="font-display text-2xl">No hay eventos verificados para esta selección</h2>
          <p className="mt-3 text-muted-foreground">
            Estamos ampliando la cobertura. La ausencia de fichas no significa que la ciudad no
            tenga espectáculos.
          </p>
        </div>
      ) : filters.view === "calendar" ? (
        <>
          <label>
            Mes{" "}
            <input
              type="month"
              value={month}
              onChange={(e) => {
                if (!e.target.value) return;
                const [y, m] = e.target.value.split("-").map(Number);
                onChange({
                  from: `${e.target.value}-01`,
                  to: `${e.target.value}-${new Date(Date.UTC(y, m, 0)).getUTCDate()}`,
                  page: 0,
                });
              }}
            />
          </label>
          <div className="overflow-x-auto mt-4">
            <div className="grid grid-cols-7 min-w-[700px] border">
              {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((d) => (
                <div key={d} className="p-3 bg-ink text-gold">
                  {d}
                </div>
              ))}
              {Array.from({ length: days.padding }, (_, i) => (
                <div key={`p${i}`} className="border p-3" />
              ))}
              {Array.from({ length: days.n }, (_, i) => {
                const date = `${month}-${String(i + 1).padStart(2, "0")}`;
                return (
                  <div key={date} className="border p-2 min-h-28">
                    <strong>{i + 1}</strong>
                    {data.items
                      .filter(
                        (b) =>
                          b.occurrences.some((o) => o.local_date === date) ||
                          (!!b.event.season_start &&
                            !!b.event.season_end &&
                            date >= b.event.season_start &&
                            date <= b.event.season_end),
                      )
                      .map((b) => (
                        <Link
                          key={b.event.id}
                          to="/agenda/evento/$slug"
                          params={{ slug: b.event.slug }}
                          className="block text-xs underline mt-2"
                        >
                          {b.event.name}
                        </Link>
                      ))}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {data.items.map((b) => (
            <EventCard key={b.event.id} bundle={b} />
          ))}
        </div>
      )}
      <div className="flex items-center justify-between mt-8">
        <button
          disabled={!filters.page}
          className="underline disabled:opacity-40"
          onClick={() => onChange({ page: filters.page - 1 })}
        >
          Anterior
        </button>
        <span>Página {filters.page + 1}</span>
        <button
          disabled={data.items.length < 25}
          className="underline disabled:opacity-40"
          onClick={() => onChange({ page: filters.page + 1 })}
        >
          Siguiente
        </button>
      </div>
      <p className="text-xs text-muted-foreground mt-4">
        Cobertura en crecimiento. Horarios locales de cada recinto. Cada página muestra hasta 25
        eventos.
      </p>
    </>
  );
}
