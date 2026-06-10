import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Menu, X, Search } from "lucide-react";
import logo from "@/assets/logo-glamour-estilo.png";

const NAV = [
  { slug: "moda", label: "Moda" },
  { slug: "belleza", label: "Belleza" },
  { slug: "celebridades", label: "Celebridades" },
  { slug: "glamour", label: "Glamour" },
  { slug: "turismo", label: "Turismo" },
  { slug: "personalidades", label: "Personalidades", to: "/personalidades" as const },
  { slug: "talento", label: "Talento", to: "/talento" as const },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);

  return (
    <header className="bg-ink text-primary-foreground border-b border-gold/20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-4 flex items-center gap-6">
        {/* Left: logo (+ mobile menu trigger) */}
        <div className="flex items-center gap-3 flex-1 lg:flex-none">
          <button
            className="lg:hidden text-white/80 hover:text-gold"
            onClick={() => setOpen(true)}
            aria-label="Abrir menú"
          >
            <Menu size={24} />
          </button>
          <Link to="/" aria-label="Glamour y Estilo · Inicio" className="block">
            <img
              src={logo}
              alt="Glamour & Estilo"
              className="h-12 sm:h-14 lg:h-16 w-auto object-contain"
              width={420}
              height={120}
            />
          </Link>
        </div>

        {/* Center: nav */}
        <nav className="hidden lg:flex flex-1 justify-center">
          <ul className="flex items-center gap-8 text-[13px] uppercase tracking-[0.18em]">
            {NAV.map((c) =>
              "to" in c && c.to ? (
                <li key={c.slug}>
                  <Link
                    to={c.to}
                    className="hover-underline text-white/85 hover:text-gold transition-colors"
                    activeProps={{ className: "text-gold" }}
                  >
                    {c.label}
                  </Link>
                </li>
              ) : (
                <li key={c.slug}>
                  <Link
                    to="/$category"
                    params={{ category: c.slug }}
                    className="hover-underline text-white/85 hover:text-gold transition-colors"
                    activeProps={{ className: "text-gold" }}
                  >
                    {c.label}
                  </Link>
                </li>
              )
            )}
          </ul>
        </nav>

        {/* Right: search */}
        <div className="flex items-center justify-end flex-1 lg:flex-none">
          <Link
            to="/buscar"
            className="text-white/80 hover:text-gold transition-colors"
            aria-label="Buscar"
          >
            <Search size={20} />
          </Link>
        </div>
      </div>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-50 bg-ink/95 backdrop-blur-sm lg:hidden">
          <div className="flex items-center justify-between p-4 border-b border-white/10">
            <img src={logo} alt="Glamour & Estilo" className="h-12 w-auto" />
            <button onClick={() => setOpen(false)} className="text-white" aria-label="Cerrar menú">
              <X size={24} />
            </button>
          </div>
          <ul className="p-6 space-y-5">
            {NAV.map((c) =>
              "to" in c && c.to ? (
                <li key={c.slug}>
                  <Link
                    to={c.to}
                    onClick={() => setOpen(false)}
                    className="font-display text-3xl text-white hover:text-gold"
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
                    className="font-display text-3xl text-white hover:text-gold"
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
