import { Link } from '@tanstack/react-router';
import { getCategories } from '@/lib/data';

/** Categorías que viven DENTRO del desplegable «Más» (menú top). */
const MAS_SLUGS = new Set(['gastronomia', 'turismo']);

export default async function SiteHeader() {
  let categories: Awaited<ReturnType<typeof getCategories>> = [];
  try {
    categories = await getCategories();
  } catch {
    // Sin base de datos configurada: el header degrada a portada + agenda.
  }

  const mascats = categories.filter((c) => MAS_SLUGS.has(c.slug));

  return (
    <header className={`print:hidden sticky top-0 z-60 bg-[#0b0a08]/90 backdrop-blur-md border-b border-line`}>
      <div className="mx-auto w-[93%] max-w-[1240px] flex items-center gap-7 h-16">
        <Link to="/" className="logo flex-none">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-glamour-estilo.png" alt="Glamour & Estilo — Celebridades · Moda · Belleza" className="h-12 w-auto" />
        </Link>

        <nav className="hidden md:flex items-center gap-1 flex-1 justify-center">
          <Link to="/" className="text-[13px] font-semibold text-muted px-3.5 py-2 rounded-full hover:text-cream hover:bg-white/5 transition">
            Portada
          </Link>
          <Link to="/revista" className="text-[13px] font-semibold text-muted px-3.5 py-2 rounded-full hover:text-cream hover:bg-white/5 transition">
            Revista
          </Link>
          {categories
            .filter((c) => !MAS_SLUGS.has(c.slug))
            .map((c) => (
              <Link key={c.id} to={`/categorias/${c.slug}`} className="text-[13px] font-semibold text-muted px-3.5 py-2 rounded-full hover:text-cream hover:bg-white/5 transition">
                {c.name}
              </Link>
            ))}
          {/* Desplegable «Más» con las secciones secundarias. */}
          {mascats.length > 0 && (
            <div className="group relative flex items-center">
              <span className="text-[13px] font-semibold text-muted px-3.5 py-2 rounded-full select-none cursor-default">Más</span>
              <div className="hidden group-hover:block group-focus-within:block absolute top-full left-0 mt-3 w-56 bg-[#131009] border border-line rounded-sm py-2 shadow-2xl z-50">
                {mascats.map((c) => (
                  <Link
                    key={c.id}
                    to={`/categorias/${c.slug}`}
                    className="block text-[13px] font-semibold text-muted hover:text-cream hover:bg-white/5 transition px-4 py-2.5 rounded-sm"
                  >
                    {c.name}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </nav>

        <div className="flex items-center gap-3">
          <Link
            to="/agenda"
            className="bg-[linear-gradient(100deg,#f6e9b6,#ecc95f_40%,#c79a2a_70%,#efdc9e)] text-[#151004] font-extrabold text-[11px] uppercase tracking-[0.1em] px-4 py-2.5 rounded-full hover:brightness-110 transition"
          >
            Agenda · eventos
          </Link>
        </div>
      </div>
    </header>
  );
}
