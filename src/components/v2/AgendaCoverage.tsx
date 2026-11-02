import AdminForm from "./AdminForm";
import {
  saveAgendaSource,
  toggleAgendaSource,
  getAgendaCoverage,
} from "@/lib/v2/agenda/admin.functions";
type Coverage = Awaited<ReturnType<typeof getAgendaCoverage>>;
export default function AgendaCoverage({ data }: { data: Coverage }) {
  if (!data.installed)
    return (
      <section className="card p-6 mb-8">
        <h2 className="serif text-2xl">Cobertura internacional</h2>
        <p className="text-muted mt-2">La actualización internacional todavía no está instalada.</p>
      </section>
    );
  return (
    <section className="card p-6 mb-8 overflow-hidden">
      <h2 className="serif text-2xl">Cobertura internacional y fuentes RSS</h2>
      <p className="text-muted text-sm mt-2">
        {data.sources.filter((s) => s.enabled).length} fuentes habilitadas · {data.reviewCount}{" "}
        eventos en revisión. Un recinto registrado todavía puede estar pendiente de verificación.
      </p>
      <details className="mt-5" open>
        <summary className="cursor-pointer text-gold">
          Meta: al menos 31 eventos por ciudad y recinto · prioridad México
        </summary>
        {!data.targets.available ? (
          <p className="text-amber-300 mt-3">
            No se pudo calcular la cobertura por ciudad: {data.targets.errors.join(", ")}
          </p>
        ) : (
          <div className="overflow-x-auto mt-3 max-h-[440px] overflow-y-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr>
                  <th>País</th>
                  <th>Ciudad / zona</th>
                  <th>Eventos próximos del motor</th>
                  <th>Faltan para 31</th>
                </tr>
              </thead>
              <tbody>
                {[...data.targets.cities]
                  .sort(
                    (a, b) =>
                      Number(b.country === "MX") - Number(a.country === "MX") ||
                      b.remaining - a.remaining,
                  )
                  .map((c) => (
                    <tr key={c.country + c.city} className="border-t border-line">
                      <td className="py-2">{c.countryName}</td>
                      <td>{c.city}</td>
                      <td className={c.remaining ? "text-amber-300" : "text-gold"}>{c.events}</td>
                      <td>{c.remaining}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </details>
      <p className="mt-3 text-sm text-gold">
        Actualización programada:{" "}
        {data.schedule.jobs === 1 &&
        data.schedule.active &&
        data.schedule.schedule === "*/30 * * * *"
          ? "activa cada 30 minutos"
          : data.schedule.jobs > 1
            ? "hay tareas duplicadas: requiere revisión"
            : "pendiente de activar o ajustar a 30 minutos"}
      </p>
      <div className="overflow-x-auto mt-5">
        <table className="w-full text-sm text-left">
          <thead>
            <tr>
              <th>País</th>
              <th>Ciudades</th>
              <th>Recintos</th>
              <th>Verificados</th>
            </tr>
          </thead>
          <tbody>
            {data.countries.map((c) => (
              <tr key={c.country} className="border-t border-line">
                <td className="py-2">{c.name}</td>
                <td>{c.cities}</td>
                <td>{c.venues}</td>
                <td>{c.verified}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-6 space-y-2">
        {data.runs.map((r) => (
          <p key={r.id} className="text-sm text-muted">
            <time>
              {new Date(r.started_at).toLocaleString("es-CO", { timeZone: "America/Bogota" })}
            </time>{" "}
            · {r.status} · {r.report.created || 0} nuevos · {r.report.updated || 0} actualizados ·{" "}
            {r.report.review || 0} en revisión
            {r.report.covers
              ? ` · portadas: ${r.report.covers.repaired} reparadas, ${r.report.covers.review} pendientes`
              : ""}
            {r.report.errors?.length ? ` · ${r.report.errors.length} errores` : ""}
            {r.report.reviewWaiting ? ` · ${r.report.reviewWaiting} en espera de reintento` : ""}
            {r.report.reviewReasons && Object.keys(r.report.reviewReasons).length
              ? ` · motivos: ${Object.entries(r.report.reviewReasons)
                  .map(([reason, count]) => `${reason}: ${count}`)
                  .join("; ")}`
              : ""}
            {r.report.recoveredSources?.length
              ? ` · ${r.report.recoveredSources.length} rutas antiguas recuperadas`
              : ""}
            {r.report.catalog?.added
              ? ` · ${r.report.catalog.added} sitios oficiales nuevos en consulta`
              : ""}
            {r.report.discovery
              ? ` · búsqueda de fuentes: ${r.report.discovery.checked} revisados, ${r.report.discovery.linked} enlazados, ${r.report.discovery.review} pendientes`
              : ""}
          </p>
        ))}
      </div>
      <details className="mt-6">
        <summary className="cursor-pointer text-gold">
          Todos los países, ciudades y recintos: cobertura real
        </summary>
        {!data.discoveryInstalled ? (
          <p className="text-amber-300 mt-3">
            Falta instalar la búsqueda de fuentes para todo el inventario.
          </p>
        ) : (
          <div className="overflow-x-auto mt-4 max-h-[600px] overflow-y-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr>
                  <th>País / ciudad</th>
                  <th>Recinto</th>
                  <th>Próximos eventos</th>
                  <th>Faltan para 31</th>
                  <th>Estado / pendiente</th>
                </tr>
              </thead>
              <tbody>
                {data.venueCoverage.map((v) => (
                  <tr key={v.id} className="border-t border-line">
                    <td className="py-2 pr-3">
                      {v.country_name} · {v.city}
                    </td>
                    <td className="pr-3">{v.name}</td>
                    <td className={v.events ? "text-gold" : "text-amber-300"}>{v.events}</td>
                    <td>{v.status === "inactive" ? "—" : Math.max(0, 31 - v.events)}</td>
                    <td className="py-2 text-muted">
                      {v.status === "inactive"
                        ? "Recinto inactivo según inventario"
                        : v.events
                          ? "Con eventos próximos"
                          : v.discovery_error ||
                            v.source_last_error ||
                            (v.discovery_state === "linked"
                              ? v.source_enabled
                                ? "Fuente enlazada; sin eventos próximos publicados"
                                : "Fuente pausada"
                              : "Búsqueda de RSS / cartelera pendiente")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </details>
      <details className="mt-6">
        <summary className="cursor-pointer text-gold">Ver fuentes y última revisión</summary>
        <div className="mt-4 space-y-4">
          {data.sources.map((s) => (
            <div key={s.id} className="border-t border-line pt-3 text-sm">
              <div className="flex justify-between gap-4">
                <b>
                  {s.name} · {s.country}
                </b>
                <AdminForm action={toggleAgendaSource}>
                  <input type="hidden" name="id" value={s.id} />
                  <input type="hidden" name="enabled" value={s.enabled ? "false" : "true"} />
                  <button className="text-gold underline">
                    {s.enabled ? "Pausar" : "Habilitar"}
                  </button>
                </AdminForm>
              </div>
              <a
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                className="break-all text-faint"
              >
                {s.url}
              </a>
              <p className="text-muted">
                Última consulta:{" "}
                {s.last_checked_at
                  ? new Date(s.last_checked_at).toLocaleString("es-CO", {
                      timeZone: "America/Bogota",
                    })
                  : "pendiente"}{" "}
                · candidatos: {s.last_candidates}
              </p>
              {s.last_error && <p className="text-amber-300 break-words">{s.last_error}</p>}
            </div>
          ))}
        </div>
      </details>
      <details className="mt-6">
        <summary className="cursor-pointer text-gold">Añadir otra cartelera o RSS oficial</summary>
        <AdminForm action={saveAgendaSource} className="grid sm:grid-cols-2 gap-3 mt-4">
          <input
            name="name"
            required
            placeholder="Nombre de la fuente"
            className="bg-transparent border border-line p-2 rounded"
          />
          <input
            name="url"
            type="url"
            required
            placeholder="https://sitio-oficial/rss"
            className="bg-transparent border border-line p-2 rounded"
          />
          <input
            name="country"
            maxLength={2}
            required
            placeholder="País ISO: MX, US, CO…"
            className="bg-transparent border border-line p-2 rounded"
          />
          <input
            name="city"
            placeholder="Ciudad (si es una fuente local)"
            className="bg-transparent border border-line p-2 rounded"
          />
          <input
            name="venue"
            placeholder="Recinto (si la fuente cubre uno solo)"
            className="bg-transparent border border-line p-2 rounded"
          />
          <input
            name="timezone"
            required
            placeholder="Zona horaria: America/Mexico_City"
            className="bg-transparent border border-line p-2 rounded"
          />
          <button className="text-gold text-left py-2">Guardar fuente oficial</button>
        </AdminForm>
      </details>
    </section>
  );
}
