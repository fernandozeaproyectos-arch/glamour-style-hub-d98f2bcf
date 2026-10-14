import { CoverPhoto } from "@/components/CoverPhoto";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { agendaEventBySlug } from "@/lib/agenda/functions";
import {
  eventImage,
  eventStructuredData,
  dateLabel,
  priceLabel,
  effectiveStatus,
} from "@/lib/agenda/presentation";
import type { Occurrence, Change } from "@/lib/agenda/types";
import { EVENT_LABELS, STATUS_LABELS } from "@/lib/agenda/types";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
export const Route = createFileRoute("/agenda/evento/$slug")({
  loader: async ({ params }) => {
    const data = await agendaEventBySlug({ data: { slug: params.slug } });
    if (!data.bundle) throw notFound();
    return data;
  },
  head: ({ loaderData }) => {
    const b = loaderData?.bundle;
    if (!b) return {};
    const url = `https://glamouryestilo.com/agenda/evento/${b.event.slug}`;
    return {
      meta: [
        { title: `${b.event.name} en ${b.city.name} · Glamour & Estilo` },
        { name: "description", content: b.event.description.slice(0, 160) },
        { property: "og:title", content: b.event.name },
        { property: "og:description", content: b.event.description.slice(0, 160) },
        { property: "og:url", content: url },
        { property: "og:image", content: eventImage(b) },
        { name: "twitter:card", content: "summary_large_image" },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify(eventStructuredData(b)).replace(/</g, "\\u003c"),
        },
      ],
    };
  },
  component: Page,
});
function Page() {
  const { bundle: b, changes, related } = Route.useLoaderData();
  if (!b) return null;
  const { event: e, venue: v, city: c } = b;
  const maps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(v.address ? `${v.address}, ${c.name}, ${c.country_name}` : `${v.name}, ${c.name}, ${c.country_name}`)}`;
  return (
    <>
      <SiteHeader />
      <main className="max-w-5xl mx-auto px-5 py-12">
        <Link to="/agenda" search={{ page: 0, view: "list" }} className="text-sm underline">
          Agenda de Espectáculos
        </Link>
        <p className="eyebrow mt-8">
          {EVENT_LABELS[e.category]} · {c.name}
        </p>
        <h1 className="font-display text-4xl sm:text-6xl mt-4">{e.name}</h1>
        {["cancelled", "postponed", "rescheduled"].includes(e.status) && (
          <p role="status" className="my-6 border border-gold p-5 text-xl">
            {STATUS_LABELS[e.status]}. Consulta la información oficial y las funciones actualizadas.
          </p>
        )}
        <figure className="my-8">
          <CoverPhoto
            kind="agenda"
            id={e.id}
            src={eventImage(b)}
            alt={e.image_alt ?? `Fotografía: ${e.name}`}
            className="w-full aspect-[1200/630] object-contain bg-ink"
          />
          <figcaption className="text-xs text-muted-foreground mt-3">
            {e.image_url ? (
              <>
                {e.image_credit}
                {e.image_source_url && (
                  <>
                    {" "}
                    ·{" "}
                    <a
                      href={e.image_source_url}
                      rel="noopener noreferrer"
                      target="_blank"
                      className="underline"
                    >
                      Procedencia
                    </a>
                  </>
                )}
                {e.image_license_url && (
                  <>
                    {" "}
                    ·{" "}
                    <a
                      href={e.image_license_url}
                      rel="noopener noreferrer"
                      target="_blank"
                      className="underline"
                    >
                      {e.image_license}
                    </a>
                  </>
                )}
              </>
            ) : (
              "Fotografía pendiente de verificación; no es una fotografía del espectáculo."
            )}
          </figcaption>
        </figure>
        <p className="font-serif-editorial text-xl whitespace-pre-line leading-relaxed">
          {e.description}
        </p>
        {e.season_start && e.season_end && (
          <p className="mt-5">
            Temporada: {e.season_start} a {e.season_end}. Los horarios de cada función se indican
            cuando están confirmados.
          </p>
        )}
        {e.series_name && (
          <p className="mt-5">
            Temporada o festival:{" "}
            <Link to="/agenda/festival/$slug" params={{ slug: e.slug }} className="underline">
              {e.series_name}
            </Link>
          </p>
        )}
        <section className="mt-10">
          <h2 className="font-display text-3xl">Fechas y boletos</h2>
          <p className="mt-2 text-sm text-muted-foreground">Horarios locales · {c.time_zone}</p>
          <div className="space-y-4 mt-5">
            {b.occurrences.map((o: Occurrence) => (
              <article key={o.id} className="border rounded p-5">
                <h3 className="text-xl font-semibold">{dateLabel(o)}</h3>
                <p>{STATUS_LABELS[effectiveStatus(o)]}</p>
                {o.artists.length > 0 && <p>{o.artists.join(", ")}</p>}
                <p className="mt-3 font-semibold">{priceLabel(o)}</p>
                <p className="text-sm text-muted-foreground">
                  {o.fees_included === true
                    ? "Incluye cargos"
                    : o.fees_included === false
                      ? "No incluye cargos"
                      : "Condiciones de cargos por confirmar"}{" "}
                  ·{" "}
                  {o.sales_status === "available"
                    ? "Venta disponible"
                    : o.sales_status === "sold_out"
                      ? "Agotado"
                      : o.sales_status === "closed"
                        ? "Venta cerrada"
                        : o.sales_status === "upcoming"
                          ? "Venta próxima"
                          : "Estado de venta por confirmar"}
                </p>
                {o.ticket_url && (
                  <a
                    href={o.ticket_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block mt-4 underline text-gold"
                  >
                    {o.seller ? `Boletos: ${o.seller}` : "Consultar boletos oficiales"}
                  </a>
                )}
                {o.ticket_check_result === "invalid" && (
                  <p className="text-sm mt-2">El enlace de venta requiere revisión.</p>
                )}
                <p className="text-xs mt-3">
                  Datos consultados:{" "}
                  {new Date(o.verified_at).toLocaleDateString("es-MX", { timeZone: c.time_zone })} ·{" "}
                  <a
                    className="underline"
                    href={o.source_url}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    Fuente
                  </a>
                </p>
              </article>
            ))}
          </div>
        </section>
        <section className="mt-10">
          <h2 className="font-display text-3xl">Dónde se realiza</h2>
          <Link
            to="/agenda/recinto/$slug"
            params={{ slug: v.slug }}
            className="block text-xl underline mt-4"
          >
            {v.name}
          </Link>
          <p className="mt-2">{v.address ?? "Domicilio por confirmar"}</p>
          <Link to="/agenda/ciudad/$slug" params={{ slug: c.slug }} className="underline">
            {c.name}, {c.region}, {c.country_name}
          </Link>
          <p className="mt-4">
            <a href={maps} target="_blank" rel="noopener noreferrer" className="underline">
              Consultar ubicación en Google Maps
            </a>
          </p>
        </section>
        {changes.length > 0 && (
          <section className="mt-10">
            <h2 className="font-display text-3xl">Actualizaciones</h2>
            {changes.map((change: Change) => (
              <p key={change.id} className="mt-3">
                Información actualizada el {new Date(change.checked_at).toLocaleDateString("es-MX")}{" "}
                ·{" "}
                <a
                  href={change.source_url}
                  className="underline"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Fuente oficial
                </a>
              </p>
            ))}
          </section>
        )}
        {related.length > 0 && (
          <section className="mt-10">
            <h2 className="font-display text-3xl">Noticias relacionadas</h2>
            {related.map((a: { slug: string; title: string }) => (
              <Link
                key={a.slug}
                to="/articulo/$slug"
                params={{ slug: a.slug }}
                className="block underline mt-3"
              >
                {a.title}
              </Link>
            ))}
          </section>
        )}
        <p className="text-xs text-muted-foreground mt-12">
          Última verificación:{" "}
          {new Date(e.verified_at).toLocaleDateString("es-MX", { timeZone: c.time_zone })}. La
          programación puede cambiar; revisa la fuente oficial antes de comprar o desplazarte.
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
