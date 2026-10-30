import { createFileRoute, Link } from '@tanstack/react-router';
import EventCard from '@/components/v2/EventCard';
import { getAgendaPage } from '@/lib/v2/public.functions';
import { COUNTRY_NAMES } from '@/lib/v2/format';
import { LdJson, abs, collectionLd, SITE_NAME } from '@/lib/v2/seo';

const COUNTRIES = [
  { code: 'MX', label: 'México' },
  { code: 'US', label: 'Estados Unidos' },
  { code: 'CO', label: 'Colombia' },
  { code: '', label: 'Internacional' },
];

export const Route = createFileRoute('/agenda/')({
  validateSearch: (search: Record<string, unknown>) => ({
    pais: typeof search.pais === 'string' ? search.pais : '',
  }),
  loaderDeps: ({ search }) => ({ pais: search.pais }),
  loader: ({ deps }) => getAgendaPage({ data: deps.pais || undefined }),
  head: () => ({
    meta: [
      { title: `Agenda de eventos del glamour: certámenes, galas, premios y conciertos — ${SITE_NAME}` },
      {
        name: 'description',
        content:
          'Agenda completa de eventos de celebridades, moda y belleza: certámenes de belleza como Miss Universo, galas de premios, alfombras rojas, pasarelas y conciertos en México, Estados Unidos, Colombia y el mundo, con fecha, lugar y portada de cada evento.',
      },
      { property: 'og:title', content: `Agenda de eventos — ${SITE_NAME}` },
      { property: 'og:description', content: 'Certámenes, galas, premios y conciertos: cada evento con fecha, lugar y portada.' },
      { property: 'og:url', content: abs('/agenda') },
      { property: 'og:type', content: 'website' },
    ],
    links: [{ rel: 'canonical', href: abs('/agenda') }],
  }),
  component: AgendaPage,
});

function AgendaPage() {
  const { events } = Route.useLoaderData();
  const { pais } = Route.useSearch();
  const country = pais && pais !== '' ? pais : undefined;

  const agendaLd = collectionLd(
    'Agenda de eventos del glamour',
    '/agenda',
    events.map((e) => ({ name: e.title, url: abs(`/agenda/${e.slug}`) })),
  );

  return (
    <main className="mx-auto w-[93%] max-w-[1240px] pt-12 pb-20">
      <LdJson data={agendaLd} />
      <nav className="text-[11px] tracking-[0.2em] uppercase text-faint mb-7">
        <Link to="/" className="hover:text-gold">Portada</Link>
        <span className="mx-2 text-gold/50">◆</span>
        <span className="text-gold">Agenda de eventos</span>
      </nav>

      <h1 className="serif font-semibold text-[clamp(34px,5vw,56px)] leading-none">
        Agenda: lo que <i className="italic text-gold">viene</i>
      </h1>
      <p className="text-muted mt-4 max-w-[60ch] text-[15px] leading-relaxed">
        Galas, pasarelas, certámenes, cumbres de belleza y eventos VIP. Próximos eventos ordenados por fecha.
      </p>
      <div className="gold-line my-8" />

      <div className="flex flex-wrap gap-2.5 mb-9">
        {COUNTRIES.map((c) => {
          const active = (c.code ?? '') === (pais ?? '');
          return (
            <Link
              key={c.code || 'int'}
              to="/agenda"
              search={{ pais: c.code }}
              className={active
                ? 'bg-[linear-gradient(100deg,#f6e9b6,#ecc95f_40%,#c79a2a_70%,#efdc9e)] text-[#151004] font-extrabold text-[12px] tracking-[0.1em] uppercase px-4 py-2 rounded-full'
                : 'border border-line-gold text-gold-hi text-[12px] tracking-[0.1em] uppercase px-4 py-2 rounded-full hover:bg-gold/10 transition'}
            >
              {c.label}
            </Link>
          );
        })}
      </div>

      {events.length === 0 ? (
        <p className="text-muted py-14 text-center">No hay eventos anunciados para este filtro. Vuelve pronto.</p>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {events.map((ev) => <EventCard key={ev.id} ev={ev} />)}
        </div>
      )}

      <p className="text-center text-faint text-[11px] tracking-[0.2em] uppercase mt-14">
        {events.length} evento{events.length === 1 ? '' : 's'} · fechas confirmadas por los organizadores{country ? ` · ${COUNTRY_NAMES[country]}` : ''}
      </p>
    </main>
  );
}
