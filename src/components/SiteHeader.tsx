import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Menu, X, Search } from "lucide-react";

interface NavItem {
  label: string;
  to?: "/buscar" | "/personalidades";
  category?: string;
  search?: { q: string };
}

const NAV: NavItem[] = [
  { label: "Fashion", category: "moda" },
  { label: "Beauty", category: "belleza" },
  { label: "Miss Universe", to: "/buscar", search: { q: "miss universe" } },
  { label: "Miss Grand", to: "/buscar", search: { q: "miss grand" } },
  { label: "Tendencias", category: "moda" },
  { label: "Editorial", to: "/personalidades" },
  { label: "Entrevistas", to: "/personalidades" },
  { label: "Lifestyle", category: "glamour" },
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

  const solid = scrolled || !transparentOnTop;

  function renderLink(item: NavItem) {
    const cls = "hover-underline opacity-90 hover:opacity-100 hover:text-gold transition-colors";
    if (item.to === "/buscar") {
      return <Link to="/buscar" search={item.search} className={cls}>{item.label}</Link>;
    }
    if (item.to === "/personalidades") {
      return <Link to="/personalidades" className={cls}>{item.label}</Link>;
    }
    return <Link to="/$category" params={{ category: item.category! }} className={cls}>{item.label}</Link>;
  }

  return (
    <header
      className={`${transparentOnTop ? "fixed" : "sticky"} top-0 inset-x-0 z-40 transition-all duration-500 ${
        solid
          ? "bg-ivory/95 backdrop-blur-md border-b border-border text-ink shadow-[0_2px_24px_-12px_rgba(9,9,9,0.15)]"
          : "bg-transparent text-white"
      }`}
    >
      <div className={`mx-auto max-w-[1400px] px-5 sm:px-8 flex items-center gap-8 transition-all duration-500 ${solid ? "py-3" : "py-5"}`}>
        {/* Logo + tagline a la izquierda */}
        <Link to="/" aria-label="Glamour & Estilo · Inicio" className="shrink-0 flex flex-col">
          <span className="font-display text-xl sm:text-2xl tracking-[0.08em] leading-none">
            GLAMOUR <span className="italic font-normal" style={{ color: 'var(--gold)' }}>&amp;</span> ESTILO
          </span>
          <span className="mt-1.5 text-[9px] uppercase tracking-[0.3em] opacity-80" style={{ color: 'var(--gold)' }}>
            Fashion · Beauty · Lifestyle · Queens
          </span>
        </Link>

        {/* Nav centro */}
        <nav className="hidden lg:flex flex-1 justify-center">
          <ul className="flex items-center gap-7 text-[10.5px] uppercase tracking-[0.22em] font-semibold">
            {NAV.map((item) => (
              <li key={item.label}>{renderLink(item)}</li>
            ))}
          </ul>
        </nav>

        {/* Search a la derecha */}
        <div className="flex items-center gap-4 ml-auto lg:ml-0">
          <Link to="/buscar" className="opacity-90 hover:text-gold transition-colors" aria-label="Buscar">
            <Search size={18} />
          </Link>
          <button
            className="lg:hidden opacity-90 hover:text-gold transition-colors"
            onClick={() => setOpen(true)}
            aria-label="Abrir menú"
          >
            <Menu size={22} />
          </button>
        </div>
      </div>

      {solid && <div className="h-px bg-gradient-to-r from-transparent via-gold/50 to-transparent" />}

      {open && (
        <div className="fixed inset-0 z-50 bg-ink/97 backdrop-blur-md lg:hidden text-white">
          <div className="flex items-center justify-between p-5 border-b border-white/10">
            <span className="font-display text-xl tracking-[0.08em]">
              GLAMOUR <span className="italic" style={{ color: 'var(--gold)' }}>&amp;</span> ESTILO
            </span>
            <button onClick={() => setOpen(false)} aria-label="Cerrar menú">
              <X size={24} />
            </button>
          </div>
          <ul className="p-8 space-y-5">
            {NAV.map((item) => (
              <li key={item.label} onClick={() => setOpen(false)}>
                <span className="font-display text-3xl">{renderLink(item)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </header>
  );
}
