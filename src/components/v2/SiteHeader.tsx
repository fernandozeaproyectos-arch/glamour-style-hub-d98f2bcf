import { useEffect, useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import * as Dialog from "@radix-ui/react-dialog";
import * as Popover from "@radix-ui/react-popover";
import { Menu, X, ArrowUpRight, Search, Instagram } from "lucide-react";
import SearchForm from "@/components/v2/SearchForm";
import type { Category } from "@/lib/v2/types";

/** Categorías que viven DENTRO del desplegable «Más» (menú top). */
const MAS_SLUGS = new Set(["gastronomia", "turismo"]);

export default function SiteHeader({ categories = [] }: { categories?: Category[] }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const location = useLocation();
  const rawQuery = (location.search as { q?: unknown }).q;
  const query = typeof rawQuery === "string" ? rawQuery.slice(0, 100) : "";
  useEffect(() => {
    const desktopNavigation = window.matchMedia("(min-width: 1280px)");
    const desktopSearch = window.matchMedia("(min-width: 1024px)");
    const closeOnResize = () => {
      if (desktopNavigation.matches) setMenuOpen(false);
      if (!desktopSearch.matches) setSearchOpen(false);
    };
    desktopNavigation.addEventListener("change", closeOnResize);
    desktopSearch.addEventListener("change", closeOnResize);
    return () => {
      desktopNavigation.removeEventListener("change", closeOnResize);
      desktopSearch.removeEventListener("change", closeOnResize);
    };
  }, []);
  useEffect(() => {
    setMenuOpen(false);
    setSearchOpen(false);
  }, [location.href]);
  const mascats = categories.filter((c) => MAS_SLUGS.has(c.slug));

  return (
    <header
      className={`print:hidden sticky top-0 z-60 bg-[#0b0a08]/90 backdrop-blur-md border-b border-line`}
    >
      <div className="mx-auto w-[93%] max-w-[1240px] flex items-center gap-3 sm:gap-7 h-16">
        <Link to="/" className="logo min-w-0 shrink">
          <img
            src="/logo-glamour-estilo.png"
            alt="Glamour & Estilo — Celebridades · Moda · Belleza"
            className="h-10 sm:h-12 w-auto max-w-full object-contain"
          />
        </Link>

        <nav
          aria-label="Menú principal"
          className="hidden xl:flex items-center gap-1 flex-1 justify-center"
        >
          <Link
            to="/"
            className="text-[13px] font-semibold text-muted px-3.5 py-2 rounded-full hover:text-cream hover:bg-white/5 transition"
          >
            Portada
          </Link>
          <Link
            to="/revista"
            className="text-[13px] font-semibold text-muted px-3.5 py-2 rounded-full hover:text-cream hover:bg-white/5 transition"
          >
            Revista
          </Link>
          {categories
            .filter((c) => !MAS_SLUGS.has(c.slug))
            .map((c) => (
              <Link
                key={c.id}
                to="/categorias/$slug"
                params={{ slug: c.slug }}
                className="text-[13px] font-semibold text-muted px-3.5 py-2 rounded-full hover:text-cream hover:bg-white/5 transition"
              >
                {c.name}
              </Link>
            ))}
          {/* Desplegable «Más» con las secciones secundarias. */}
          {
            <div className="group relative flex items-center">
              <span className="text-[13px] font-semibold text-muted px-3.5 py-2 rounded-full select-none cursor-default">
                Más
              </span>
              <div className="hidden group-hover:block group-focus-within:block absolute top-full left-0 mt-3 w-56 bg-[#131009] border border-line rounded-sm py-2 shadow-2xl z-50">
                <a
                  href="/modelos"
                  className="block text-[13px] font-semibold text-muted hover:text-cream px-4 py-2.5"
                >
                  Agencia de modelos
                </a>
                {mascats.map((c) => (
                  <Link
                    key={c.id}
                    to="/categorias/$slug"
                    params={{ slug: c.slug }}
                    className="block text-[13px] font-semibold text-muted hover:text-cream hover:bg-white/5 transition px-4 py-2.5 rounded-sm"
                  >
                    {c.name}
                  </Link>
                ))}
              </div>
            </div>
          }
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
          <a
            href="https://www.instagram.com/glamouryestilo.official/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Instagram de Glamour & Estilo (abre en una pestaña nueva)"
            title="@glamouryestilo.official"
            className="grid h-10 w-10 place-items-center rounded-full border border-line-gold text-gold hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-gold"
          >
            <Instagram size={21} aria-hidden="true" />
          </a>

          <Popover.Root open={searchOpen} onOpenChange={setSearchOpen}>
            <Popover.Trigger asChild>
              <button
                type="button"
                aria-label={searchOpen ? "Cerrar búsqueda" : "Abrir búsqueda"}
                title="Buscar"
                className="hidden lg:grid h-11 w-11 place-items-center rounded-full border border-line-gold text-gold hover:bg-white/5 data-[state=open]:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
              >
                <Search size={21} aria-hidden="true" />
              </button>
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Content
                align="end"
                sideOffset={12}
                collisionPadding={16}
                aria-label="Buscar en Glamour & Estilo"
                className="z-[70] w-[min(90vw,420px)] rounded-2xl border border-line-gold bg-ink p-4 shadow-2xl outline-none"
              >
                <SearchForm defaultQuery={query} onSearch={() => setSearchOpen(false)} />
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
          <Link
            to="/agenda"
            search={{ pais: "" }}
            style={{ color: "#000000" }}
            className="bg-[linear-gradient(100deg,#f6e9b6,#ecc95f_40%,#c79a2a_70%,#efdc9e)] text-black font-extrabold text-[11px] uppercase tracking-[0.1em] px-3 sm:px-4 py-2.5 rounded-full hover:brightness-110 transition whitespace-nowrap"
          >
            <span className="sm:hidden">Agenda</span>
            <span className="hidden sm:inline">Agenda · eventos</span>
          </Link>
          <Dialog.Root open={menuOpen} onOpenChange={setMenuOpen}>
            <Dialog.Trigger asChild>
              <button
                type="button"
                aria-label="Abrir menú"
                className="xl:hidden grid h-11 w-11 place-items-center rounded-full border border-line-gold text-gold hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
              >
                <Menu size={23} aria-hidden="true" />
              </button>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="ge-menu-overlay fixed inset-0 z-[70] bg-black/70 backdrop-blur-sm" />
              <Dialog.Content className="ge-menu-panel fixed inset-y-0 right-0 z-[80] flex w-[min(90vw,400px)] flex-col border-l border-line-gold bg-ink shadow-2xl outline-none">
                <div className="flex items-center justify-between border-b border-line px-6 pb-5 pt-[max(1.25rem,env(safe-area-inset-top))]">
                  <Dialog.Title className="serif text-3xl text-cream">
                    Explora <span className="italic text-gold">Glamour</span>
                  </Dialog.Title>
                  <Dialog.Close asChild>
                    <button
                      type="button"
                      aria-label="Cerrar menú"
                      className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line text-gold hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-gold"
                    >
                      <X size={22} aria-hidden="true" />
                    </button>
                  </Dialog.Close>
                </div>
                <Dialog.Description className="sr-only">
                  Navega por las noticias, las secciones, la revista y la agenda de eventos de
                  Glamour & Estilo.
                </Dialog.Description>
                <div className="flex-1 overflow-y-auto overscroll-contain px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5">
                  <SearchForm defaultQuery={query} onSearch={() => setMenuOpen(false)} />
                  <nav aria-label="Menú móvil" className="mt-6 flex flex-col">
                    <Dialog.Close asChild>
                      <Link to="/" className="ge-menu-link">
                        Portada
                      </Link>
                    </Dialog.Close>
                    <Dialog.Close asChild>
                      <Link to="/revista" className="ge-menu-link">
                        Revista
                      </Link>
                    </Dialog.Close>
                    <Dialog.Close asChild>
                      <Link to="/media-kit" className="ge-menu-link">
                        Media Kit
                      </Link>
                    </Dialog.Close>
                    <Dialog.Close asChild>
                      <Link to="/agenda" search={{ pais: "" }} className="ge-menu-link text-gold">
                        Agenda de eventos <ArrowUpRight size={20} aria-hidden="true" />
                      </Link>
                    </Dialog.Close>
                    <Dialog.Close asChild>
                      <a
                        href="https://www.instagram.com/glamouryestilo.official/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ge-menu-link text-gold"
                      >
                        Síguenos en Instagram <ArrowUpRight size={20} aria-hidden="true" />
                      </a>
                    </Dialog.Close>
                    <Dialog.Close asChild>
                      <a
                        href="mailto:contacto@glamouryestilo.com"
                        className="ge-menu-link break-all text-gold"
                      >
                        Contacto por correo
                      </a>
                    </Dialog.Close>
                    <p className="tiny-caps mb-2 mt-8 text-muted">Secciones</p>
                    <a href="/modelos" className="block py-3 text-gold">
                      Agencia de modelos
                    </a>
                    {categories.map((c) => (
                      <Dialog.Close key={c.id} asChild>
                        <Link
                          to="/categorias/$slug"
                          params={{ slug: c.slug }}
                          className="ge-menu-link"
                        >
                          {c.name}
                        </Link>
                      </Dialog.Close>
                    ))}
                  </nav>
                </div>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      </div>
      <div className="mx-auto w-[93%] max-w-[680px] pb-3 lg:hidden">
        <SearchForm defaultQuery={query} />
      </div>
    </header>
  );
}
