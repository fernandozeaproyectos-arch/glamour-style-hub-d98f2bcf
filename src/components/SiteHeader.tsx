import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Menu, X, Search } from "lucide-react";
import logo from "@/assets/logo-glamour-estilo.png";

const NAV = [
  { slug: "moda", label: "Fashion" },
  { slug: "belleza", label: "Beauty" },
  { slug: "celebridades", label: "Celebridades" },
  { slug: "glamour", label: "Lifestyle" },
  { slug: "turismo", label: "Travel" },
  { slug: "personalidades", label: "Personalidades", to: "/personalidades" as const },
  { slug: "certamenes", label: "Certámenes", to: "/buscar" as const, search: { q: "miss" } as const },
];

interface Props {
  /** If true, header starts transparent on top of a hero, then solidifies on scroll. */
  transparentOnTop?: boolean;
}

export function SiteHeader({ transparentOnTop = false }: Props) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const solid = scrolled || !transparentOnTop;

  return (
    <header
      className={`${transparentOnTop ? "fixed" : "sticky"} top-0 inset-x-0 z-40 transition-all duration-500 ${
        solid
          ? "bg-ivory/95 backdrop-blur-md border-b border-border text-ink shadow-[0_2px_24px_-12px_rgba(9,9,9,0.15)]"
          : "bg-transparent text-white"
      }`}
    >
      <div className={`mx-auto max-w-7xl px-4 sm:px-6 flex items-center gap-6 transition-all duration-500 ${solid ? "py-3" : "py-5"}`}>
        {/* Left — mobile menu + desktop nav */}
        <div className="flex items-center gap-6 flex-1">
          <button
            className="lg:hidden opacity-90 hover:text-gold transition-colors"
            onClick={() => setOpen(true)}
            aria-label="Abrir menú"
          >
            <Menu size={22} />
          </button>
          <nav className="hidden lg:flex">
            <ul className="flex items-center gap-7 text-[11px] uppercase tracking-[0.24em] font-semibold">
              {NAV.slice(0, 4).map((c) =>
                "to" in c && c.to ? (
                  <li key={c.slug}>
                    <Link to={c.to} search={(c as any).search} className="hover-underline opacity-90 hover:opacity-100 hover:text-gold transition-colors">
                      {c.label}
                    </Link>
                  </li>
                ) : (
                  <li key={c.slug}>
                    <Link to="/$category" params={{ category: c.slug }} className="hover-underline opacity-90 hover:opacity-100 hover:text-gold transition-colors">
                      {c.label}
                    </Link>
                  </li>
                )
              )}
            </ul>
          </nav>
        </div>

        {/* Center — masthead */}
        <Link to="/" aria-label="Glamour y Estilo · Inicio" className="block shrink-0">
          {solid ? (
            <img
              src={logo}
              alt="Glamour & Estilo"
              className={`w-auto object-contain transition-all duration-500 ${scrolled ? "h-9 sm:h-11" : "h-12 sm:h-14"}`}
              width={420}
              height={120}
            />
          ) : (
            <span className="font-display text-2xl sm:text-3xl tracking-[0.06em] text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.4)]">
              Glamour <span className="italic text-gold-bright">&amp;</span> Estilo
            </span>
          )}
        </Link>

        {/* Right */}
        <div className="flex items-center justify-end gap-7 flex-1">
          <nav className="hidden lg:flex">
            <ul className="flex items-center gap-7 text-[11px] uppercase tracking-[0.24em] font-semibold">
              {NAV.slice(4).map((c) =>
                "to" in c && c.to ? (
                  <li key={c.slug}>
                    <Link to={c.to} search={(c as any).search} className="hover-underline opacity-90 hover:opacity-100 hover:text-gold transition-colors">
                      {c.label}
                    </Link>
                  </li>
                ) : (
                  <li key={c.slug}>
                    <Link to="/$category" params={{ category: c.slug }} className="hover-underline opacity-90 hover:opacity-100 hover:text-gold transition-colors">
                      {c.label}
                    </Link>
                  </li>
                )
              )}
            </ul>
          </nav>
          <Link to="/buscar" className="opacity-90 hover:text-gold transition-colors" aria-label="Buscar">
            <Search size={18} />
          </Link>
        </div>
      </div>

      {/* Hairline accent */}
      {solid && <div className="h-px bg-gradient-to-r from-transparent via-gold/50 to-transparent" />}

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-50 bg-ink/97 backdrop-blur-md lg:hidden text-white">
          <div className="flex items-center justify-between p-4 border-b border-white/10">
            <img src={logo} alt="Glamour & Estilo" className="h-12 w-auto" />
            <button onClick={() => setOpen(false)} aria-label="Cerrar menú">
              <X size={24} />
            </button>
          </div>
          <ul className="p-8 space-y-6">
            {NAV.map((c) =>
              "to" in c && c.to ? (
                <li key={c.slug}>
                  <Link
                    to={c.to}
                    search={(c as any).search}
                    onClick={() => setOpen(false)}
                    className="font-display text-4xl hover:text-gold transition-colors"
                  >
                    {c.label}
                  </Link>
                </li>
              ) : (
                <li key={c.slug}>
                  <Link
                    to="/$category"
                    params={{ category: c.slug }}
                    onClick={() => setOpen(false)}
                    className="font-display text-4xl hover:text-gold transition-colors"
                  >
                    {c.label}
                  </Link>
                </li>
              )
            )}
          </ul>
        </div>
      )}
    </header>
  );
}
