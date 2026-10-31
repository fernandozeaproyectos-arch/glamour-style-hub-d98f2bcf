import { Link } from "@tanstack/react-router";
import type { EventRow } from "@/lib/v2/types";
import { COUNTRY_NAMES, formatEventDate } from "@/lib/v2/format";

export default function EventCard({ ev }: { ev: EventRow }) {
  const { d, my } = formatEventDate(
    ev.agenda_date_precision === "date" ? ev.agenda_starts_on : ev.starts_at,
    ev.agenda_date_precision === "date",
    ev.agenda_timezone || undefined,
  );
  return (
    <Link
      to="/agenda/$slug"
      params={{ slug: ev.slug }}
      className="card p-7 relative overflow-hidden block"
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(140px 90px at 100% 0%, rgba(212,175,55,.14), transparent 70%)",
        }}
      />
      {ev.image_url && (
        // Portada VERIFICADA del evento (crítico: todo evento la tiene).
        <img
          src={ev.image_url}
          alt={ev.agenda_image_caption || ev.title}
          referrerPolicy="no-referrer"
          className="w-full h-44 object-cover object-[50%_22%] rounded-sm mb-4 relative"
          loading="lazy"
          decoding="async"
          width={640}
          height={360}
        />
      )}
      <div className="flex items-baseline gap-2.5 relative">
        <span className="serif text-[42px] font-bold leading-none gold-text">{d}</span>
        <span className="text-[10px] tracking-[0.28em] uppercase text-faint">{my}</span>
      </div>
      <h3 className="serif text-[23px] font-semibold leading-[1.15] mt-3.5 relative">{ev.title}</h3>
      {ev.venue && (
        <p className="mt-2.5 text-[12px] text-muted relative">
          <b className="text-gold text-[9px] tracking-[0.22em] uppercase mr-2">
            {ev.country ? (COUNTRY_NAMES[ev.country] ?? ev.country) : "—"}
          </b>
          {[ev.venue, ev.city].filter(Boolean).join(" · ")}
          {ev.starts_at && ev.agenda_date_precision !== "date"
            ? ` · ${new Date(ev.starts_at).toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit", timeZone: ev.agenda_timezone || "UTC" })}`
            : ""}
        </p>
      )}
      {ev.category && (
        <div className="flex gap-2 mt-5 relative">
          <span className="text-[9px] tracking-[0.2em] uppercase border border-line text-muted px-2.5 py-1 rounded-full">
            {ev.category}
          </span>
          {ev.is_featured && (
            <span className="text-[9px] tracking-[0.2em] uppercase border border-line-gold text-gold px-2.5 py-1 rounded-full">
              Destacado
            </span>
          )}
        </div>
      )}
    </Link>
  );
}
