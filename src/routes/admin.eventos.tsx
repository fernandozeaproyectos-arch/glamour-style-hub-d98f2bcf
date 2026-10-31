import { createFileRoute, Link } from "@tanstack/react-router";
import { COUNTRY_NAMES } from "@/lib/v2/format";
import { getAgendaCoverage } from "@/lib/v2/agenda/admin.functions";
import AgendaCoverage from "@/components/v2/AgendaCoverage";
import AdminForm from "@/components/v2/AdminForm";
import { getAdminEvents } from "@/lib/v2/admin-data.functions";
import { createEvent, deleteEvent } from "@/lib/v2/admin.functions";

const CATS = ["Gala", "Pasarela", "Certamen", "Belleza", "VIP", "Fin de año", "Otro"];
const COUNTRIES = Object.entries(COUNTRY_NAMES)
  .sort((a, b) => a[1].localeCompare(b[1], "es"))
  .map(([code, label]) => ({ code, label }));

const inputCls =
  "w-full bg-black/30 border border-line rounded-lg px-3 py-2.5 text-[13px] outline-none focus:border-gold transition";

export const Route = createFileRoute("/admin/eventos")({
  loader: async () => {
    const [events, coverage] = await Promise.all([getAdminEvents(), getAgendaCoverage()]);
    return { events, coverage };
  },
  component: AdminEventsPage,
});

function AdminEventsPage() {
  const { events, coverage } = Route.useLoaderData();

  return (
    <main className="mx-auto w-[93%] max-w-[1240px] py-10">
      <h1 className="serif text-[30px] font-semibold mb-8">Agenda de eventos</h1>

      <AgendaCoverage data={coverage} />

      <AdminForm action={createEvent} className="card p-6 mb-10 grid sm:grid-cols-3 gap-4">
        <div className="sm:col-span-3">
          <label className="tiny-caps text-gold font-bold block mb-2">Título del evento</label>
          <input
            name="title"
            required
            className={inputCls}
            placeholder="Ej.: Gala benéfica Oro de la Sierra"
          />
        </div>
        <div className="sm:col-span-3">
          <label className="tiny-caps text-gold font-bold block mb-2">Descripción</label>
          <textarea
            name="description"
            rows={3}
            className={inputCls}
            placeholder="Detalles, invitados, programa..."
          />
        </div>
        <div>
          <label className="tiny-caps text-gold font-bold block mb-2">Inicio</label>
          <input type="datetime-local" name="starts_at" className={inputCls} />
        </div>
        <div>
          <label className="tiny-caps text-gold font-bold block mb-2">Fin (opcional)</label>
          <input type="datetime-local" name="ends_at" className={inputCls} />
        </div>
        <div>
          <label className="tiny-caps text-gold font-bold block mb-2">Tipo</label>
          <select name="category" className={inputCls}>
            {CATS.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="tiny-caps text-gold font-bold block mb-2">País</label>
          <select name="country" className={inputCls}>
            {COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="tiny-caps text-gold font-bold block mb-2">Ciudad</label>
          <input name="city" className={inputCls} placeholder="Cancún" />
        </div>
        <div>
          <label className="tiny-caps text-gold font-bold block mb-2">Sede</label>
          <input name="venue" className={inputCls} placeholder="Gran Salón Cancún" />
        </div>
        <div>
          <label className="tiny-caps text-gold font-bold block mb-2">
            URL entradas (opcional)
          </label>
          <input name="ticket_url" className={inputCls} placeholder="https://..." />
        </div>
        <label className="flex items-center gap-2.5 text-[12px] text-muted sm:col-span-2 self-end pb-2">
          <input type="checkbox" name="is_featured" className="accent-gold" /> Destacar
        </label>
        <button className="sm:col-span-3 bg-[linear-gradient(100deg,#f6e9b6,#ecc95f_40%,#c79a2a_70%,#efdc9e)] text-[#151004] font-extrabold text-[11px] uppercase tracking-[0.1em] py-3.5 rounded-xl hover:brightness-110 transition">
          + Agregar evento
        </button>
      </AdminForm>

      <div className="card overflow-hidden">
        {events.length === 0 ? (
          <p className="text-muted text-center py-12">
            Aún no hay eventos. Crea el primero arriba.
          </p>
        ) : (
          events.map((ev) => (
            <div
              key={ev.id}
              className="flex items-center gap-4 p-4 border-b border-line last:border-b-0"
            >
              <div className="flex-none w-12 text-center">
                <b className="serif text-[20px] gold-text block leading-none">
                  {ev.starts_at ? new Date(ev.starts_at).getDate() : "—"}
                </b>
                <span className="text-[8px] tracking-[0.18em] uppercase text-faint">
                  {ev.starts_at
                    ? new Date(ev.starts_at).toLocaleDateString("es-CO", { month: "short" })
                    : ""}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <Link
                  to="/agenda/$slug"
                  params={{ slug: ev.slug }}
                  className="text-[14px] font-bold hover:text-gold-hi"
                >
                  {ev.title}
                </Link>
                <div className="text-faint text-[11px]">
                  {ev.category} · {ev.city} · {ev.country} {ev.is_featured && "· destacado"}
                </div>
              </div>
              <AdminForm
                action={deleteEvent}
                confirm={`¿Borrar el evento «${ev.title}»?`}
                className="flex-none"
              >
                <input type="hidden" name="id" value={ev.id} />
                <button className="text-[11px] uppercase tracking-wide border border-red-900/60 px-3 py-1.5 rounded-lg text-red-400/90 hover:bg-red-950/40 transition">
                  Borrar
                </button>
              </AdminForm>
            </div>
          ))
        )}
      </div>
    </main>
  );
}
