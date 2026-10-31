import { createFileRoute, Link } from "@tanstack/react-router";
import NewsCard from "@/components/v2/NewsCard";
import EventCard from "@/components/v2/EventCard";
import { getHomeData } from "@/lib/v2/public.functions";
import { COUNTRY_NAMES, formatEventDate } from "@/lib/v2/format";
import { abs, SITE_NAME, pageSeo } from "@/lib/v2/seo";

export const Route = createFileRoute("/")({
  loader: () => getHomeData(),
  head: () =>
    pageSeo({
      title: `${SITE_NAME}: noticias de celebridades, moda y belleza`,
      description:
        "Noticias de celebridades, espectáculos, moda, belleza y certámenes. Consulta la agenda de eventos y la revista digital de Glamour & Estilo.",
      path: "/",
    }),
  component: HomePage,
});

function fmtDate(date: string | null): string {
  if (!date) return "";
  return new Date(date).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" });
}

function HomePage() {
  const { headline, latest, categories, events, area } = Route.useLoaderData();

  const catById = new Map(categories.map((c) => [c.id, c]));
  const catName = (id: string | null) => (id ? (catById.get(id)?.name ?? "") : "");

  const others = latest.filter((a) => a.id !== headline?.id);
  // Mosaico 5 noticias: IZQUIERDA 2 (la principal + una) · DERECHA 3.
  const heroLeft = others[0] ?? null;
  const heroRight = others.slice(1, 4).filter(Boolean);
  const edicion = others.slice(4, 12);

  return (
    <main>
      {/* ── HERO mosaico estilo Monte Carlo ── */}
      <section className="mx-auto w-[93%] max-w-[1240px] pt-14">
        <div className="grid md:[grid-template-columns:1.25fr_0.8fr] gap-[18px] items-stretch md:h-[1180px]">
          {/* IZQUIERDA: noticia principal + segunda noticia (2 filas) */}
          <div className="flex flex-col gap-[18px] min-h-0">
            {headline ? (
              <Link
                to="/noticias/$slug"
                params={{ slug: headline.slug }}
                className="card group overflow-hidden flex flex-col flex-[1.55] min-h-0 hover:!transform-none"
              >
                <div className="flex-1 min-h-[220px] md:min-h-0 img-placeholder relative overflow-hidden">
                  {headline.image_url && (
                    <img
                      fetchPriority="high"
                      src={headline.image_url}
                      alt={headline.title}
                      referrerPolicy="no-referrer"
                      className="kenburns cover-img"
                    />
                  )}
                  <span className="absolute top-4 left-4 z-10 flex items-center gap-2 bg-black/55 backdrop-blur border border-line-gold text-gold-hi text-[10px] tracking-[0.22em] uppercase px-3 py-1.5 rounded-full">
                    <span className="w-1.5 h-1.5 rounded-full bg-gold gold-pulse" />
                    Historia principal
                  </span>
                </div>
                <div className="p-7 flex-none flex flex-col gap-2.5">
                  <span className="text-gold text-[11px] tracking-[0.22em] uppercase font-bold">
                    ◆ {catName(headline.category_id) || "Portada"}
                  </span>
                  <h1 className="serif font-semibold text-[clamp(26px,2.6vw,34px)] leading-[1.1] group-hover:text-gold-hi transition-colors duration-300">
                    {headline.title}
                  </h1>
                  {headline.lead && (
                    <p className="text-muted text-[14px] leading-relaxed line-clamp-2 hidden sm:block">
                      {headline.lead}
                    </p>
                  )}
                  <div className="pt-3 border-t border-line text-[11px] tracking-[0.14em] uppercase text-faint flex gap-3">
                    <b className="text-gold-hi font-semibold">Redacción G&amp;E</b>
                    <span>{fmtDate(headline.published_at)}</span>
                  </div>
                </div>
              </Link>
            ) : (
              <div className="card p-10 flex items-center justify-center text-center flex-[1.55]">
                <p className="text-muted">Aún no hay noticias publicadas.</p>
              </div>
            )}
            {/* Segunda noticia de la columna izquierda */}
            {heroLeft && (
              <Link
                key={heroLeft.id}
                to="/noticias/$slug"
                params={{ slug: heroLeft.slug }}
                data-reveal
                className="card group overflow-hidden flex flex-col flex-1 min-h-0 hover:!transform-none"
              >
                <div className="flex-1 min-h-[150px] md:min-h-0 relative overflow-hidden shine img-placeholder">
                  {heroLeft.image_url ? (
                    <img
                      loading="lazy"
                      decoding="async"
                      src={heroLeft.image_url}
                      alt={heroLeft.title}
                      referrerPolicy="no-referrer"
                      className="cover-img transition-transform duration-[900ms] group-hover:scale-[1.07]"
                    />
                  ) : (
                    <div className="w-full h-full grid place-items-center text-[40px] text-gold/30 serif">
                      ◆
                    </div>
                  )}
                </div>
                <div className="p-5 flex-none flex flex-col gap-2">
                  <span className="text-gold text-[10px] tracking-[0.24em] uppercase font-bold">
                    ◆ {catName(heroLeft.category_id)}
                  </span>
                  <h3 className="serif text-[20px] font-semibold leading-[1.15] line-clamp-2 group-hover:text-gold-hi transition-colors">
                    {heroLeft.title}
                  </h3>
                  <time className="text-[10px] text-faint tracking-[0.1em] uppercase mt-auto">
                    {fmtDate(heroLeft.published_at)}
                  </time>
                </div>
              </Link>
            )}
          </div>

          {/* Tres tarjetas a la derecha, cada una un tercio del alto */}
          <div className="flex flex-col gap-[18px] min-h-0">
            {heroRight.map((a, i) => (
              <Link
                key={a.id}
                to="/noticias/$slug"
                params={{ slug: a.slug }}
                data-reveal
                style={{ "--reveal-delay": `${(i + 1) * 90}ms` } as React.CSSProperties}
                className="card group overflow-hidden flex flex-col flex-1 min-h-0 hover:!transform-none"
              >
                <div className="flex-1 min-h-[150px] md:min-h-0 relative overflow-hidden shine img-placeholder">
                  {a.image_url ? (
                    <img
                      loading="lazy"
                      decoding="async"
                      src={a.image_url}
                      alt={a.title}
                      referrerPolicy="no-referrer"
                      className="cover-img transition-transform duration-[900ms] group-hover:scale-[1.07]"
                    />
                  ) : (
                    <div className="w-full h-full grid place-items-center text-[36px] text-gold/30 serif">
                      ◆
                    </div>
                  )}
                </div>
                <div className="p-4 flex-none flex flex-col gap-1.5 min-h-0">
                  <span className="text-gold text-[9px] tracking-[0.24em] uppercase font-bold flex-none">
                    ◆ {catName(a.category_id)}
                  </span>
                  <h3 className="serif text-[16px] font-semibold leading-[1.22] line-clamp-2 group-hover:text-gold-hi transition-colors">
                    {a.title}
                  </h3>
                  <time className="text-[9px] text-faint tracking-[0.1em] uppercase mt-auto">
                    {fmtDate(a.published_at)}
                  </time>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── Edición de hoy + sidebar ── */}
      <section className="mx-auto w-[93%] max-w-[1240px] py-12 grid lg:[grid-template-columns:1fr_340px] gap-9">
        <div>
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-[15px] tracking-[0.28em] uppercase text-muted font-bold">
              La edición de <i className="text-gold not-italic normal-case font-serif">hoy</i>
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-px bg-line border border-line rounded-[14px] overflow-hidden">
            {edicion.map((a) => (
              <Link
                key={a.id}
                to="/noticias/$slug"
                params={{ slug: a.slug }}
                data-reveal
                className="bg-card group p-5 hover:bg-card-2 transition flex gap-4"
              >
                <div className="flex-none w-32 aspect-[16/9] rounded-[10px] overflow-hidden relative bg-[#161208]">
                  {a.image_url ? (
                    <img
                      loading="lazy"
                      decoding="async"
                      src={a.image_url}
                      alt={a.title}
                      referrerPolicy="no-referrer"
                      className="cover-img transition-transform duration-700 group-hover:scale-110"
                    />
                  ) : (
                    <div className="w-full h-full img-placeholder grid place-items-center text-[22px] text-gold/30 serif">
                      ◆
                    </div>
                  )}
                </div>
                <span className="flex-1 min-w-0">
                  <span className="text-gold text-[10px] tracking-[0.24em] uppercase font-bold">
                    {catName(a.category_id)}
                  </span>
                  <h3 className="serif text-[19px] font-semibold leading-[1.16] mt-2 group-hover:text-gold-hi transition-colors">
                    {a.title}
                  </h3>
                  <time className="block mt-2.5 text-[10px] text-faint tracking-[0.18em] uppercase">
                    {fmtDate(a.published_at)}
                  </time>
                </span>
              </Link>
            ))}
          </div>
        </div>

        {/* Sidebar: próximos eventos + categorías */}
        <aside className="flex flex-col gap-5">
          <div className="card p-6" data-reveal>
            <div className="flex justify-between items-center mb-4">
              <b className="text-[12px] tracking-[0.26em] uppercase text-gold">
                ◆ Próximos eventos
              </b>
              <Link
                to="/agenda"
                search={{ pais: "" }}
                className="text-[11px] text-muted hover:text-gold-hi"
              >
                Ver todos
              </Link>
            </div>
            <div className="flex flex-col">
              {events.slice(0, 4).map((ev) => (
                <Link
                  key={ev.id}
                  to="/agenda/$slug"
                  params={{ slug: ev.slug }}
                  className="flex gap-3.5 py-3.5 border-t border-line first:border-t-0 first:pt-0"
                >
                  {ev.image_url && (
                    <img
                      src={ev.image_url}
                      alt={ev.agenda_image_caption || ev.title}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      width={80}
                      height={64}
                      className="flex-none w-20 h-16 object-cover object-[50%_22%] rounded-[10px]"
                    />
                  )}
                  <span className="flex-none w-11 h-[52px] border border-line-gold rounded-[10px] bg-gold/5 grid place-items-center place-content-center text-center">
                    <span className="serif text-[20px] font-bold text-gold-hi leading-none">
                      {
                        formatEventDate(
                          ev.agenda_date_precision === "date" ? ev.agenda_starts_on : ev.starts_at,
                          ev.agenda_date_precision === "date",
                          ev.agenda_timezone || undefined,
                        ).d
                      }
                    </span>
                    <span className="text-[8px] tracking-[0.2em] uppercase text-faint">
                      {
                        formatEventDate(
                          ev.agenda_date_precision === "date" ? ev.agenda_starts_on : ev.starts_at,
                          ev.agenda_date_precision === "date",
                          ev.agenda_timezone || undefined,
                        ).my
                      }
                    </span>
                  </span>
                  <span>
                    <span className="text-[13px] font-bold leading-snug block">{ev.title}</span>
                    <span className="text-faint text-[11px] mt-1 block">{ev.city ?? ""}</span>
                  </span>
                </Link>
              ))}
              {events.length === 0 && (
                <p className="text-faint text-[13px] py-4">Aún no hay eventos anunciados.</p>
              )}
            </div>
          </div>

          <div
            className="card p-6"
            data-reveal
            style={{ "--reveal-delay": "110ms" } as React.CSSProperties}
          >
            <div className="flex justify-between items-center mb-2">
              <b className="text-[12px] tracking-[0.26em] uppercase text-gold">◆ Por categoría</b>
            </div>
            <div className="flex flex-col">
              {categories.map((c) => (
                <Link
                  key={c.id}
                  to="/categorias/$slug"
                  params={{ slug: c.slug }}
                  className="flex justify-between items-center py-3 border-t border-line first:border-t-0 text-[13px] hover:text-gold-hi transition"
                >
                  <b className="font-bold">{c.name}</b>
                  <span className="text-[11px] text-faint">ver →</span>
                </Link>
              ))}
            </div>
          </div>

          <div
            className="card text-center p-7"
            data-reveal
            style={{ "--reveal-delay": "220ms" } as React.CSSProperties}
          >
            <div className="serif text-[22px] font-semibold leading-snug">
              La edición de mañana,
              <br />
              <em className="not-italic text-gold">en tu correo</em>
            </div>
            <p className="text-muted text-[13px] my-2.5">Resumen diario premium. Sin ruido.</p>
            <form
              className="flex border border-line-gold rounded-full overflow-hidden"
              action="/api/public/newsletter"
              method="post"
            >
              <input
                placeholder="Tu correo"
                name="email"
                className="flex-1 bg-transparent outline-none px-4 py-2.5 text-[13px] min-w-0"
              />
              <button className="bg-[linear-gradient(100deg,#f6e9b6,#ecc95f_40%,#c79a2a_70%,#efdc9e)] text-[#151004] font-extrabold px-4 text-[12px]">
                →
              </button>
            </form>
          </div>
        </aside>
      </section>

      {/* ── Agenda destacada ── */}
      <section className="mx-auto w-[93%] max-w-[1240px] pb-16">
        {area && (
          <p className="text-sm text-gold mb-3">
            Eventos de {area.city || COUNTRY_NAMES[area.country] || area.country} y otros destinos
          </p>
        )}
        <div className="flex justify-between items-center mb-6">
          <h2 className="serif text-[34px] font-semibold">
            Agenda: lo que <i className="italic text-gold">viene</i>
          </h2>
          <Link
            to="/agenda"
            search={{ pais: "" }}
            className="text-[12px] tracking-[0.14em] uppercase text-gold hover:text-gold-hi"
          >
            Agenda completa →
          </Link>
        </div>
        {events.length > 0 ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4" data-reveal>
            {events.slice(0, 3).map((ev) => (
              <EventCard key={ev.id} ev={ev} />
            ))}
          </div>
        ) : (
          <p className="text-muted py-6">
            No hay próximos eventos disponibles. Consulta la agenda completa.
          </p>
        )}
      </section>
    </main>
  );
}
