import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Menu, X, Search } from "lucide-react";
import logoAsset from "@/assets/logo-glamour-estilo.png.asset.json";

interface NavItem {
  label: string;
  to?: "/talento" | "/personalidades" | "/revista" | "/temas";
  category?: string;
}

const NAV: NavItem[] = [
  { label: "Moda", category: "moda" },
  { label: "Belleza", category: "belleza" },
  { label: "Certámenes", category: "certamenes" },
  { label: "Glamour", category: "glamour" },
  { label: "Turismo", category: "turismo" },
  { label: "Gastronomía", category: "gastronomia" },
  { label: "Personalidades", to: "/personalidades" },
  { label: "Revista", to: "/revista" },
  { label: "Temas", to: "/temas" },
  { label: "Talento", to: "/talento" },

];


interface Props { transparentOnTop?: boolean; }

export function SiteHeader({ transparentOnTop = false }: Props) {
  const [open, setOpen] = useState(false);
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
    if (item.to === "/talento") {
      return <Link to="/talento" className={cls} onClick={onClick}>{item.label}</Link>;
    }
    if (item.to === "/revista") {
      return <Link to="/revista" className={cls} onClick={onClick}>{item.label}</Link>;
    }
    if (item.to === "/temas") {
      return <Link to="/temas" className={cls} onClick={onClick}>{item.label}</Link>;
    }

    if (item.to === "/personalidades") {
      return <Link to="/personalidades" className={cls} onClick={onClick}>{item.label}</Link>;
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
        {/* Logo */}
        <Link to="/" aria-label="Glamour & Estilo · Inicio" className="shrink-0 block">
          <img
            src={logoAsset.url}
            alt="Glamour & Estilo"
            className={`block w-auto transition-all duration-500 ${solid ? "h-12 sm:h-14" : "h-16 sm:h-20"} ${solid ? "" : "drop-shadow-[0_2px_12px_rgba(0,0,0,0.6)]"}`}
          />
        </Link>

        {/* Nav centro */}
        <nav className="hidden lg:flex flex-1 justify-center">
          <ul className="flex items-center gap-7 text-[11px] uppercase tracking-[0.22em] font-semibold">
            {NAV.map((item) => (
              <li key={item.label}>{renderLink(item)}</li>
            ))}
          </ul>
        </nav>

        {/* Search a la derecha */}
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
