import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  agendaAdminData,
  saveAgendaEvent,
  saveAgendaVenue,
  saveAgendaSource,
  runAgendaNow,
} from "@/lib/agenda/functions";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

export const Route = createFileRoute("/_authenticated/admin/agenda")({
  head: () => ({
    meta: [
      { title: "Administrar agenda · Glamour & Estilo" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: Page,
});
const example = JSON.stringify(
  {
    event: {
      slug: "nombre-del-evento-edicion",
      identity_key: "fuente:identificador-estable",
      venue_id: "UUID_DEL_RECINTO",
      name: "Nombre oficial",
      category: "concert",
      description: "Descripción original respaldada por la programación oficial.",
      status: "confirmed",
      is_published: false,
      source_url: "https://sitio-oficial.example/evento",
      verified_at: "FECHA_ISO",
    },
    occurrences: [
      {
        source_key: "identificador-de-funcion",
        local_date: "AAAA-MM-DD",
        local_time: null,
        time_zone: "America/Mexico_City",
        source_url: "https://sitio-oficial.example/evento",
        verified_at: "FECHA_ISO",
      },
    ],
  },
  null,
  2,
);
function Page() {
  const client = useQueryClient();
  const [tab, setTab] = useState<"event" | "venue" | "source">("event");
  const [text, setText] = useState(example);
  const [notice, setNotice] = useState("");
  const query = useQuery({ queryKey: ["agenda-admin"], queryFn: () => agendaAdminData() });
  const save = useMutation({
    mutationFn: async () => {
      const data = JSON.parse(text);
      if (tab === "event") return saveAgendaEvent({ data });
      if (tab === "venue") return saveAgendaVenue({ data });
      return saveAgendaSource({ data });
    },
    onSuccess: () => {
      setNotice("Guardado correctamente");
      client.invalidateQueries({ queryKey: ["agenda-admin"] });
    },
    onError: (e) => setNotice(e.message),
  });
  const run = useMutation({
    mutationFn: () => runAgendaNow(),
    onSuccess: (result) => {
      setNotice(JSON.stringify(result));
      client.invalidateQueries({ queryKey: ["agenda-admin"] });
    },
    onError: (e) => setNotice(e.message),
  });
  const data = query.data;
  return (
    <>
      <SiteHeader />
      <main className="max-w-7xl mx-auto px-5 py-12">
        <h1 className="font-display text-4xl">Administrar Agenda de Espectáculos</h1>
        <div className="flex gap-5 mt-5">
          <Link to="/agenda" search={{ page: 0, view: "list" }} className="underline">
            Ver agenda
          </Link>
          <Link to="/admin/noticias" className="underline">
            Noticias
          </Link>
        </div>
        {query.isPending ? (
          <p className="mt-8">Cargando…</p>
        ) : query.error ? (
          <p role="alert" className="mt-8">
            {query.error.message}
          </p>
        ) : (
          data && (
            <>
              <h2 className="font-display text-3xl mt-10">Cobertura y pendientes</h2>
              <p className="mt-3 text-muted-foreground">
                Recintos candidatos no equivalen a cobertura verificada. Esta vista carga hasta
                1,000 eventos y 10,000 funciones.
              </p>
              <div className="overflow-auto mt-5 max-h-96">
                <table className="w-full text-sm">
                  <thead>
                    <tr>
                      <th className="text-left p-2">Ciudad</th>
                      <th>Recintos</th>
                      <th>Verificados</th>
                      <th>Fuentes</th>
                      <th>Próximos confirmados</th>
                      <th>Pendientes</th>
                      <th>Sin foto autorizada</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.cities
                      .filter((c) => data.venues.some((v) => v.city_id === c.id))
                      .map((c) => {
                        const ids = data.venues.filter((v) => v.city_id === c.id).map((v) => v.id);

                        return (
                          <tr key={c.id} className="border-b">
                            <td className="p-2">
                              {c.name} · {c.country_code}
                            </td>
                            <td className="text-center">{ids.length}</td>
                            <td className="text-center">
                              {
                                data.venues.filter((v) => v.city_id === c.id && v.is_verified)
                                  .length
                              }
                            </td>
                            <td className="text-center">
                              {data.sources.filter((s) => s.city_id === c.id && s.enabled).length}
                            </td>
                            <td className="text-center">
                              {data.coverage.find((row) => row.city_id === c.id)?.upcoming_events ??
                                0}
                            </td>
                            <td className="text-center">
                              {data.coverage.find((row) => row.city_id === c.id)?.pending_events ??
                                0}
                            </td>
                            <td className="text-center">
                              {data.coverage.find((row) => row.city_id === c.id)?.missing_photo ??
                                0}
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
              <h2 className="font-display text-3xl mt-10">Fuentes y actualización</h2>
              <button
                disabled={run.isPending}
                onClick={() => run.mutate()}
                className="border rounded px-4 py-2 mt-4 disabled:opacity-40"
              >
                Revisar fuentes habilitadas
              </button>
              <ul className="mt-5 space-y-3">
                {data.sources.map((s) => (
                  <li key={s.id} className="border rounded p-3">
                    <button
                      className="underline"
                      onClick={() => {
                        setTab("source");
                        setText(
                          JSON.stringify(
                            {
                              id: s.id,
                              name: s.name,
                              url: s.url,
                              city_id: s.city_id,
                              format: s.format,
                              enabled: s.enabled,
                              permission_note: s.permission_note,
                            },
                            null,
                            2,
                          ),
                        );
                      }}
                    >
                      {s.name}
                    </button>{" "}
                    · {s.enabled ? "Activa" : "Pendiente"} · {s.last_result ?? "Sin consulta"}
                    <p className="text-xs">
                      {s.last_checked_at ?? "No verificada"} · Próxima consulta: {s.next_check_at}
                    </p>
                  </li>
                ))}
              </ul>
              <h2 className="font-display text-3xl mt-10">Cambios recientes</h2>
              {data.changes.map((c) => (
                <details key={c.id} className="border p-3 my-2">
                  <summary>
                    {c.kind} · {c.checked_at}
                  </summary>
                  <pre className="text-xs whitespace-pre-wrap">
                    {JSON.stringify(c.changes, null, 2)}
                  </pre>
                  <a
                    className="underline"
                    href={c.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Fuente
                  </a>
                </details>
              ))}
              <h2 className="font-display text-3xl mt-10">Recintos</h2>
              <div className="max-h-80 overflow-auto mt-5 grid gap-2 sm:grid-cols-2">
                {data.venues.map((v) => (
                  <button
                    key={v.id}
                    className="text-left border rounded p-3"
                    onClick={() => {
                      setTab("venue");
                      const { verified_at, ...fields } = v;
                      void verified_at;
                      setText(JSON.stringify(fields, null, 2));
                    }}
                  >
                    {v.name} · {v.is_verified ? "Verificado" : "Por verificar"}
                    <span className="block text-xs">
                      {v.city_id} · {v.id}
                    </span>
                  </button>
                ))}
              </div>
              <h2 className="font-display text-3xl mt-10">Eventos</h2>
              <ul className="mt-4 space-y-3">
                {data.events.map((e) => (
                  <li key={e.id} className="border rounded p-3">
                    {e.name} · {e.status} · {e.is_published ? "Publicado" : "Pendiente"}
                    <button
                      className="ml-4 underline"
                      onClick={() => {
                        setTab("event");
                        const { id, updated_at, ...fields } = e;
                        void updated_at;
                        setText(
                          JSON.stringify(
                            {
                              event: fields,
                              occurrences: data.occurrences
                                .filter((o) => o.event_id === id)
                                .map(
                                  ({
                                    id,
                                    event_id,
                                    ticket_checked_at,
                                    ticket_check_result,
                                    ...rest
                                  }) => {
                                    void id;
                                    void event_id;
                                    void ticket_checked_at;
                                    void ticket_check_result;
                                    return rest;
                                  },
                                ),
                            },
                            null,
                            2,
                          ),
                        );
                      }}
                    >
                      Editar ficha y funciones
                    </button>
                  </li>
                ))}
              </ul>
              <details className="mt-8">
                <summary>Registro de verificaciones</summary>
                {data.checks.map((c) => (
                  <p key={c.id}>
                    {c.checked_at} · {c.result} · {c.items} fichas
                  </p>
                ))}
              </details>
            </>
          )
        )}
        <section className="mt-12 border rounded p-5">
          <h2 className="font-display text-3xl">Editor de datos</h2>
          <p className="text-sm mt-3">
            Verifica fuentes, ubicación y permisos antes de activar. Puedes enviar los mismos datos
            mediante el MCP editorial. Los ejemplos no son eventos reales.
          </p>
          <div className="flex gap-4 my-4">
            {(["event", "venue", "source"] as const).map((t) => (
              <button
                key={t}
                className="underline"
                onClick={() => {
                  setTab(t);
                  setText(
                    t === "event"
                      ? example
                      : t === "venue"
                        ? JSON.stringify(
                            {
                              slug: "nombre-del-recinto",
                              name: "Nombre oficial",
                              city_id: data?.cities[0]?.id ?? "",
                              address: null,
                              website: null,
                              is_verified: false,
                            },
                            null,
                            2,
                          )
                        : JSON.stringify(
                            {
                              name: "Fuente oficial",
                              url: "https://sitio-oficial.example",
                              format: "jsonld",
                              city_id: null,
                              enabled: false,
                              permission_note: null,
                            },
                            null,
                            2,
                          ),
                  );
                }}
              >
                {t === "event" ? "Evento" : t === "venue" ? "Recinto" : "Fuente"}
              </button>
            ))}
          </div>
          <label htmlFor="agenda-json">Datos de {tab}</label>
          <textarea
            id="agenda-json"
            rows={20}
            className="block w-full border rounded p-3 font-mono text-sm bg-background mt-2"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <button
            disabled={save.isPending}
            onClick={() => save.mutate()}
            className="bg-ink text-gold rounded px-5 py-3 mt-4"
          >
            Guardar con validación
          </button>
          <p role="status" className="mt-4 whitespace-pre-wrap">
            {notice}
          </p>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
