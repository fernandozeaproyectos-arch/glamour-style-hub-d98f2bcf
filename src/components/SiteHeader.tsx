import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Menu, X, Search, ChevronDown } from "lucide-react";
import logoAsset from "@/assets/logo-glamour-estilo.png.asset.json";

interface NavItem {
  label: string;
  to?: "/" | "/talento" | "/personalidades" | "/revista" | "/coberturas" | "/agenda";
  category?: string;
}

// Única fuente de datos para el menú de escritorio y móvil.
const NAV: NavItem[] = [
  { label: "Inicio", to: "/" },
  { label: "Celebridades", category: "celebridades" },
  { label: "Certámenes", category: "certamenes" },
  { label: "Coberturas", to: "/coberturas" },
  { label: "Revista", to: "/revista" },
  { label: "Agenda", to: "/agenda" },
];

const MORE: NavItem[] = [
  { label: "Moda", category: "moda" },
  { label: "Belleza", category: "belleza" },
  { label: "Personalidades", to: "/personalidades" },
  { label: "Talento", to: "/talento" },
];

interface Props { transparentOnTop?: boolean; }

export function SiteHeader({ transparentOnTop = false }: Props) {
  const [open, setOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 60);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
      return () => { document.body.style.overflow = ""; };
    }
  }, [open]);

  const solid = scrolled || !transparentOnTop;

  function renderLink(item: NavItem, onClick?: () => void) {
    const cls = "hover-underline opacity-90 hover:opacity-100 hover:text-gold transition-colors";
    if (item.to) {
      return <Link to={item.to} className={cls} onClick={onClick}>{item.label}</Link>;
    }
    return <Link to="/$category" params={{ category: item.category! }} className={cls} onClick={onClick}>{item.label}</Link>;
  }

  return (
    <header
      className={`${transparentOnTop ? "fixed" : "sticky"} top-0 inset-x-0 z-40 transition-all duration-500 ${
        solid
          ? "bg-ivory/95 backdrop-blur-md border-b border-border text-ink shadow-[0_2px_24px_-12px_rgba(9,9,9,0.15)]"
          : "bg-transparent text-white"
      }`}
    >
      <div className={`mx-auto max-w-[1400px] px-5 sm:px-8 flex items-center gap-8 transition-all duration-500 ${solid ? "py-2.5" : "py-3.5"}`}>
        <Link to="/" aria-label="Glamour & Estilo · Inicio" className="shrink-0 block">
          <img
            src={logoAsset.url}
            alt="Glamour & Estilo"
            className={`block w-auto transition-all duration-500 ${solid ? "h-12 sm:h-14" : "h-16 sm:h-20"} ${solid ? "" : "drop-shadow-[0_2px_12px_rgba(0,0,0,0.6)]"}`}
          />
        </Link>

        <nav className="hidden lg:flex flex-1 justify-center">
          <ul className="flex items-center gap-7 text-[11px] uppercase tracking-[0.22em] font-semibold">
            {NAV.map((item) => (
              <li key={item.label}>{renderLink(item)}</li>
            ))}
            <li
              className="relative"
              onMouseEnter={() => setMoreOpen(true)}
              onMouseLeave={() => setMoreOpen(false)}
            >
              <button
                type="button"
                onClick={() => setMoreOpen(true)}
                aria-expanded={moreOpen}
                className="flex items-center gap-1 uppercase tracking-[0.22em] font-semibold opacity-90 hover:text-gold transition-colors"
              >
                Más <ChevronDown size={12} />
              </button>
              {moreOpen && (
                <ul className="absolute right-0 top-full pt-3 min-w-[180px]">
                  <div className="bg-ivory text-ink border border-border shadow-lg py-2">
                    {MORE.map((item) => (
                      <li key={item.label} className="px-5 py-2">{renderLink(item, () => setMoreOpen(false))}</li>
                    ))}
                  </div>
                </ul>
              )}
            </li>
          </ul>
        </nav>

        <div className="flex items-center gap-4 ml-auto lg:ml-0">
          <Link to="/buscar" search={{ q: "" }} className="opacity-90 hover:text-gold transition-colors" aria-label="Buscar">
            <Search size={18} />
          </Link>
          <button
            className="lg:hidden opacity-90 hover:text-gold transition-colors"
            onClick={() => setOpen(true)}
            aria-label="Abrir menú"
          >
            <Menu size={24} />
          </button>
        </div>
      </div>

      {solid && <div className="h-px bg-gradient-to-r from-transparent via-gold/50 to-transparent" />}

      {open && (
        <div className="fixed inset-0 z-[60] bg-ink/97 backdrop-blur-md lg:hidden text-white overflow-y-auto">
          <div className="flex items-center justify-between p-5 border-b border-white/10">
            <img src={logoAsset.url} alt="Glamour & Estilo" className="h-12 w-auto" />
            <button onClick={() => setOpen(false)} aria-label="Cerrar menú" className="p-2">
              <X size={26} />
            </button>
          </div>
          <ul className="p-8 space-y-6">
            {NAV.map((item) => (
              <li key={item.label}>
                <span className="font-display text-2xl tracking-[0.1em] uppercase">
                  {renderLink(item, () => setOpen(false))}
                </span>
              </li>
            ))}
            <li>
              <button
                type="button"
                onClick={() => setMoreOpen((v) => !v)}
                aria-expanded={moreOpen}
                className="flex items-center gap-2 font-display text-2xl tracking-[0.1em] uppercase opacity-90"
              >
                Más <ChevronDown size={18} className={moreOpen ? "rotate-180" : ""} />
              </button>
              {moreOpen && (
                <ul className="mt-4 pl-5 space-y-4 border-l border-white/15">
                  {MORE.map((item) => (
                    <li key={item.label} className="font-display text-xl tracking-[0.1em] uppercase">
                      {renderLink(item, () => setOpen(false))}
                    </li>
                  ))}
                </ul>
              )}
            </li>
            <li className="pt-6 border-t border-white/10">
              <Link
                to="/buscar"
                search={{ q: "" }}
                onClick={() => setOpen(false)}
                className="font-display text-2xl tracking-[0.1em] uppercase opacity-90 hover:text-gold transition-colors"
              >
                Buscar
              </Link>
            </li>
          </ul>
        </div>
      )}
    </header>
  );
}
