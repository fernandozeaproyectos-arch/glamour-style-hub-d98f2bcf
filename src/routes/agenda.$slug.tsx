import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { getEventPage } from "@/lib/v2/public.functions";
import { COUNTRY_NAMES, formatDateEs } from "@/lib/v2/format";
import { LdJson, abs, breadcrumbLd, eventLd, pageSeo, SITE_NAME } from "@/lib/v2/seo";

const TIPOS: Record<string, string> = {
  certamen: "certámenes de belleza",
  premios: "galas de premios",
  gala: "galas",
  concierto: "conciertos",
  festival: "festivales",
  pasarela: "pasarelas y moda",
  estreno: "estrenos",
};

export const Route = createFileRoute("/agenda/$slug")({
  loader: async ({ params }) => {
    const data = await getEventPage({ data: params.slug });
    if (!data) throw notFound();
    return data;
  },
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [{ name: "robots", content: "noindex, follow" }] };
    const { event } = loaderData;
    return pageSeo({
      title: `${event.title} — ${SITE_NAME}`,
      path: `/agenda/${event.slug}`,
      image: event.image_url,
      description:
        event.description ||
        `${event.title}: fecha y lugar en ${event.city || "la agenda de Glamour & Estilo"}.`,
    });
  },
  component: EventDetailPage,
});

function EventDetailPage() {
  const { event: ev, related } = Route.useLoaderData();

  return (
    <main className="mx-auto w-[94%] max-w-[760px] pt-12 pb-20">
      <LdJson data={eventLd(ev)} />
      <LdJson
        data={breadcrumbLd([
          { name: "Portada", url: abs("/") },
          { name: "Agenda de eventos", url: abs("/agenda") },
          { name: ev.title.slice(0, 110), url: abs(`/agenda/${ev.slug}`) },
        ])}
      />
      <nav className="text-[11px] tracking-[0.2em] uppercase text-faint mb-7">
        <Link to="/" className="hover:text-gold">
          Portada
        </Link>
        <span className="mx-2 text-gold/50">◆</span>
        <Link to="/agenda" search={{ pais: "" }} className="hover:text-gold">
          Agenda
        </Link>
      </nav>

      <span className="text-gold text-[11px] tracking-[0.26em] uppercase font-bold">
        ◆ {ev.category ?? "Evento"}
      </span>
      <h1 className="serif font-semibold text-[clamp(30px,4.5vw,44px)] leading-[1.1] mt-3">
        {ev.title}
      </h1>

      {ev.agenda_status && ev.agenda_status !== "scheduled" && (
        <p className="mt-5 text-amber-300 font-semibold">
          {ev.agenda_status === "cancelled"
            ? "Evento cancelado"
            : "Evento aplazado: consulta la fuente oficial"}
        </p>
      )}

      {ev.image_url && (
        <img
          src={ev.image_url}
          alt={ev.agenda_image_caption || ev.title}
          referrerPolicy="no-referrer"
          className="w-full max-h-[460px] object-cover rounded-sm mt-7"
        />
      )}

      {ev.agenda_image_license && ev.agenda_image_source && (
        <p className="mt-3 text-xs text-muted leading-relaxed">
          {ev.agenda_image_caption} Foto: {ev.agenda_image_credit} ·{" "}
          <a
            href={ev.agenda_image_source}
            target="_blank"
            rel="noopener noreferrer"
            className="underline"
          >
            Procedencia
          </a>{" "}
          ·{" "}
          <a
            href={ev.agenda_image_license}
            target="_blank"
            rel="license noopener noreferrer"
            className="underline"
          >
            Licencia
          </a>
        </p>
      )}

      <div className="card p-7 mt-8 grid grid-cols-1 sm:grid-cols-2 gap-6">
        <div>
          <div className="tiny-caps text-gold font-bold mb-1">Inicio</div>
          <span className="text-[15px]">
            {ev.agenda_date_precision === "date" && ev.agenda_starts_on
              ? new Date(ev.agenda_starts_on + "T12:00:00Z").toLocaleDateString("es-CO", {
                  dateStyle: "full",
                  timeZone: "UTC",
                })
              : formatDateEs(
                  ev.starts_at,
                  { dateStyle: "full", timeStyle: "short" },
                  ev.agenda_timezone || undefined,
                )}
            {ev.agenda_date_precision === "date" && (
              <span className="block text-sm text-muted">Horario por confirmar</span>
            )}
          </span>
        </div>
        {ev.ends_at && (
          <div>
            <div className="tiny-caps text-gold font-bold mb-1">Fin</div>
            <span className="text-[15px]">
              {formatDateEs(
                ev.ends_at,
                { dateStyle: "full", timeStyle: "short" },
                ev.agenda_timezone || undefined,
              )}
            </span>
          </div>
        )}
        <div>
          <div className="tiny-caps text-gold font-bold mb-1">Lugar</div>
          <span className="text-[15px]">
            {[ev.venue, ev.city, ev.country ? (COUNTRY_NAMES[ev.country] ?? ev.country) : ""]
              .filter(Boolean)
              .join(" · ") || "Por confirmar"}
          </span>
        </div>
        {ev.ticket_url && (
          <div>
            <div className="tiny-caps text-gold font-bold mb-1">Entradas</div>
            <a
              href={ev.ticket_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-gold hover:text-gold-hi underline decoration-dotted"
            >
              Comprar / revisar
            </a>
          </div>
        )}
      </div>

      {ev.description && (
        <p className="text-[17px] leading-[1.8] text-cream/85 mt-8 whitespace-pre-line">
          {ev.description}
        </p>
      )}

      {ev.source_name && (
        <p className="text-muted text-[13px] mt-10">
          Evento difundido por <b className="text-cream">{ev.source_name}</b>.
        </p>
      )}

      {related.length > 0 && (
        <section className="mt-14">
          <div className="tiny-caps text-gold font-bold tracking-[0.2em] uppercase mb-6">
            ◆ Noticias de este evento
          </div>
          <div className="grid gap-3">
            {related.map((n) => (
              <Link
                key={n.slug}
                to="/noticias/$slug"
                params={{ slug: n.slug }}
                className="card group flex items-center gap-4 p-4 hover:border-gold/60 transition-colors"
              >
                {n.image_url && (
                  <img
                    src={n.image_url}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-24 h-16 object-cover rounded-sm flex-shrink-0"
                    loading="lazy"
                  />
                )}
                <div className="min-w-0">
                  <h3 className="serif text-[16px] leading-snug group-hover:text-gold transition-colors">
                    {n.title}
                  </h3>
                  <span className="text-faint text-[12px] block mt-1">
                    {n.published_at
                      ? new Date(n.published_at).toLocaleDateString("es-ES", {
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        })
                      : ""}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
