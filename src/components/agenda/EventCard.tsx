import { CoverPhoto } from "@/components/CoverPhoto";
import { Link } from "@tanstack/react-router";
import type { EventBundle } from "@/lib/agenda/types";
import { EVENT_LABELS, STATUS_LABELS } from "@/lib/agenda/types";
import { eventImage, dateLabel, priceLabel, effectiveStatus } from "@/lib/agenda/presentation";
export function EventCard({ bundle }: { bundle: EventBundle }) {
  const o = bundle.occurrences[0];
  if (!o) return null;
  const state =
    bundle.event.season_end &&
    bundle.event.season_end >=
      new Intl.DateTimeFormat("en-CA", {
        timeZone: bundle.city.time_zone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date())
      ? bundle.event.status
      : effectiveStatus(o);
  return (
    <article className="border border-border bg-background overflow-hidden rounded-lg">
      <Link to="/agenda/evento/$slug" params={{ slug: bundle.event.slug }}>
        <CoverPhoto
          kind="agenda"
          id={bundle.event.id}
          src={eventImage(bundle)}
          alt={bundle.event.image_alt ?? `Portada editorial: ${bundle.event.name}`}
          loading="lazy"
          className="aspect-[1200/630] w-full object-cover"
        />
      </Link>
      <div className="p-5 space-y-3">
        <p className="eyebrow">
          {EVENT_LABELS[bundle.event.category]} · {STATUS_LABELS[state]}
        </p>
        <h2 className="font-display text-2xl">
          <Link to="/agenda/evento/$slug" params={{ slug: bundle.event.slug }}>
            {bundle.event.name}
          </Link>
        </h2>
        <p>
          {bundle.event.season_start && bundle.event.season_end
            ? `Temporada: ${bundle.event.season_start} a ${bundle.event.season_end}`
            : dateLabel(o)}
        </p>
        <p className="text-muted-foreground">
          {bundle.venue.name} · {bundle.city.name}, {bundle.city.country_name}
        </p>
        <p className="font-semibold">{priceLabel(o)}</p>
        <p className="text-xs text-muted-foreground">
          {o.sales_status === "available"
            ? "Venta disponible"
            : o.sales_status === "sold_out"
              ? "Agotado"
              : o.sales_status === "upcoming"
                ? "Venta próxima"
                : o.sales_status === "closed"
                  ? "Venta cerrada"
                  : "Estado de venta por confirmar"}
        </p>
        <div className="flex flex-wrap gap-4 text-sm">
          <Link
            to="/agenda/evento/$slug"
            params={{ slug: bundle.event.slug }}
            className="underline"
          >
            Ver evento
            {bundle.occurrences.length > 1 ? ` · ${bundle.occurrences.length} funciones` : ""}
          </Link>
          {o.ticket_url && !["cancelled", "finished"].includes(state) && (
            <a
              href={o.ticket_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-gold underline"
            >
              Boletos oficiales
            </a>
          )}
        </div>
        {!bundle.event.image_url && (
          <small className="text-muted-foreground">Fotografía pendiente de verificación</small>
        )}
      </div>
    </article>
  );
}
