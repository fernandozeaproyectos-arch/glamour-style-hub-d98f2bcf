import { createFileRoute } from "@tanstack/react-router";
import AdminForm from "@/components/v2/AdminForm";
import { getAdminFeeds } from "@/lib/v2/admin-data.functions";
import { getLayoutData } from "@/lib/v2/public.functions";
import { createFeed, toggleFeed, deleteFeed } from "@/lib/v2/admin.functions";

const inputCls =
  "w-full bg-black/30 border border-line rounded-lg px-3 py-2.5 text-[13px] outline-none focus:border-gold transition";

const SUGGESTED: Array<{ name: string; url: string; country: string; cats: string[] }> = [
  { name: "Elle", url: "https://www.elle.com/rss/all.xml", country: "US", cats: ["Moda"] },
  { name: "Elle Belleza", url: "https://www.elle.com/es/rss/", country: "ES", cats: ["Belleza"] },
  {
    name: "Cosmopolitan",
    url: "https://www.cosmopolitan.com/rss/all.xml",
    country: "US",
    cats: ["Belleza", "Celebridades"],
  },
  {
    name: "Town & Country",
    url: "https://www.townandcountrymag.com/rss/all.xml",
    country: "US",
    cats: ["Realeza"],
  },
  {
    name: "Us Weekly",
    url: "https://www.usmagazine.com/feed",
    country: "US",
    cats: ["Celebridades"],
  },
  { name: "Page Six", url: "https://pagesix.com/feed/", country: "US", cats: ["Celebridades"] },
  { name: "WWD", url: "https://wwd.com/feed/", country: "US", cats: ["Moda"] },
  {
    name: "Mexico News Daily",
    url: "https://mexiconewsdaily.com/feed/",
    country: "MX",
    cats: ["México"],
  },
  { name: "People", url: "https://people.com/feed/", country: "US", cats: ["Celebridades"] },
];

export const Route = createFileRoute("/admin/fuentes")({
  loader: async () => {
    const [feeds, { categories }] = await Promise.all([getAdminFeeds(), getLayoutData()]);
    return { feeds, categories };
  },
  component: AdminFeedsPage,
});

function AdminFeedsPage() {
  const { feeds, categories } = Route.useLoaderData();

  return (
    <main className="mx-auto w-[93%] max-w-[1240px] py-10">
      <h1 className="serif text-[30px] font-semibold mb-2">Fuentes RSS</h1>
      <p className="text-muted text-[14px] mb-8">
        Cada fuente activa alimenta el motor editorial. Prioridad: artistas, cantantes y conciertos
        de CDMX y Guadalajara, México y Latinoamérica. Revisión cada 30 minutos, sin cupo diario;
        una fuente activa no garantiza noticias publicables.
      </p>

      <AdminForm action={createFeed} className="card p-6 mb-10 grid sm:grid-cols-5 gap-4">
        <div>
          <label className="tiny-caps text-gold font-bold block mb-2">Nombre</label>
          <input name="name" required className={inputCls} placeholder="People en Español" />
        </div>
        <div className="sm:col-span-2">
          <label className="tiny-caps text-gold font-bold block mb-2">URL del feed</label>
          <input name="url" required className={inputCls} placeholder="https://sitio.com/feed" />
        </div>
        <div>
          <label className="tiny-caps text-gold font-bold block mb-2">Categoría sugerida</label>
          <select name="category_id" className={inputCls}>
            <option value="">— automática —</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="tiny-caps text-gold font-bold block mb-2">País</label>
          <select name="country" className={inputCls}>
            <option value="">Internacional</option>
            <option value="MX">México</option>
            <option value="US">EE. UU.</option>
            <option value="CO">Colombia</option>
            <option value="ES">España</option>
          </select>
        </div>
        <button className="sm:col-span-5 bg-[linear-gradient(100deg,#f6e9b6,#ecc95f_40%,#c79a2a_70%,#efdc9e)] text-[#151004] font-extrabold text-[11px] uppercase tracking-[0.1em] py-3.5 rounded-xl hover:brightness-110 transition">
          + Agregar fuente
        </button>
      </AdminForm>

      {/* Sugerencias rápidas */}
      <div className="card p-6 mb-10">
        <b className="text-gold text-[10px] tracking-[0.24em] uppercase block mb-4">
          Sugerencias para empezar
        </b>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {SUGGESTED.map((s) => (
            <div key={s.url} className="border border-line rounded-lg p-3 text-[12px]">
              <b className="block mb-1">{s.name}</b>
              <span className="text-faint block truncate">{s.url}</span>
              <span className="text-gold/80 block mt-1">{s.cats.join(" · ")}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="card overflow-hidden">
        {feeds.length === 0 ? (
          <p className="text-muted text-center py-12">Sin fuentes todavía.</p>
        ) : (
          feeds.map((f) => (
            <div
              key={f.id}
              className="flex items-center gap-4 p-4 border-b border-line last:border-b-0"
            >
              <span
                className={`flex-none w-2 h-2 rounded-full ${f.active ? "bg-gold" : "bg-line"}`}
              />
              <div className="flex-1 min-w-0">
                <b className="text-[14px]">{f.name}</b>
                <div className="text-faint text-[11px] truncate">{f.url}</div>
                <div className="text-faint text-[11px]">
                  {f.country ? `País: ${f.country}` : "Internacional"}
                  {f.last_error
                    ? ` · ERROR: ${f.last_error}`
                    : f.last_fetched_at
                      ? ` · última lectura: ${new Date(f.last_fetched_at).toLocaleString("es-CO")}`
                      : ""}
                </div>
              </div>
              <AdminForm action={toggleFeed} className="flex-none">
                <input type="hidden" name="id" value={f.id} />
                <input type="hidden" name="active" value={String(!f.active)} />
                <button className="text-[11px] uppercase tracking-wide border border-line px-3 py-1.5 rounded-lg text-muted hover:border-line-gold hover:text-gold-hi transition">
                  {f.active ? "Pausar" : "Activar"}
                </button>
              </AdminForm>
              <AdminForm
                action={deleteFeed}
                confirm={`¿Borrar la fuente «${f.name}»?`}
                className="flex-none"
              >
                <input type="hidden" name="id" value={f.id} />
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
