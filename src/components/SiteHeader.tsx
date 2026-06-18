import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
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

function todayLabel() {
  try {
    return new Date().toLocaleDateString("es-ES", {
      weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
    }).toUpperCase();
  } catch {
    return "";
  }
}

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [date, setDate] = useState("");

  useEffect(() => {
    setDate(todayLabel());
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className="sticky top-0 z-40 bg-ink text-primary-foreground">
      {/* Top date / tagline bar */}
      <div className="hidden md:block border-b border-white/10">
        <div className="mx-auto max-w-7xl px-6 py-2 flex items-center justify-between text-[10px] tracking-[0.28em] uppercase text-white/55">
          <span>{date}</span>
          <span className="text-gold/80">Moda · Belleza · Celebridades · Glamour · Turismo</span>
          <span>Edición Digital</span>
        </div>
      </div>

      <div className={`transition-all duration-500 border-b border-gold/15 ${scrolled ? "py-2" : "py-5"}`}>
        <div className="mx-auto max-w-7xl px-4 sm:px-6 flex items-center gap-6">
          {/* Left: mobile menu */}
          <div className="flex items-center gap-3 flex-1 lg:flex-1">
            <button
              className="lg:hidden text-white/85 hover:text-gold transition-colors"
              onClick={() => setOpen(true)}
              aria-label="Abrir menú"
            >
              <Menu size={24} />
            </button>
            {/* Left nav (desktop) */}
            <nav className="hidden lg:flex">
              <ul className="flex items-center gap-7 text-[11px] uppercase tracking-[0.24em]">
                {NAV.slice(0, 3).map((c) => (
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
                ))}
              </ul>
            </nav>
          </div>

          {/* Center: logo as masthead */}
          <Link to="/" aria-label="Glamour y Estilo · Inicio" className="block shrink-0">
            <img
              src={logo}
              alt="Glamour & Estilo"
              className={`w-auto object-contain transition-all duration-500 ${scrolled ? "h-10 sm:h-12" : "h-14 sm:h-16 lg:h-20"}`}
              width={420}
              height={120}
            />
          </Link>

          {/* Right nav + search */}
          <div className="flex items-center justify-end gap-7 flex-1">
            <nav className="hidden lg:flex">
              <ul className="flex items-center gap-7 text-[11px] uppercase tracking-[0.24em]">
                {NAV.slice(3).map((c) =>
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
            <Link
              to="/buscar"
              className="text-white/85 hover:text-gold transition-colors"
              aria-label="Buscar"
            >
              <Search size={18} />
            </Link>
          </div>
        </div>
      </div>

      {/* Hairline gold accent */}
      <div className="h-px bg-gradient-to-r from-transparent via-gold/60 to-transparent" />

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-50 bg-ink/97 backdrop-blur-md lg:hidden">
          <div className="flex items-center justify-between p-4 border-b border-white/10">
            <img src={logo} alt="Glamour & Estilo" className="h-12 w-auto" />
            <button onClick={() => setOpen(false)} className="text-white" aria-label="Cerrar menú">
              <X size={24} />
            </button>
          </div>
          <ul className="p-8 space-y-6">
            {NAV.map((c) =>
              "to" in c && c.to ? (
                <li key={c.slug}>
                  <Link
                    to={c.to}
                    onClick={() => setOpen(false)}
                    className="font-display text-4xl text-white hover:text-gold transition-colors"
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
                    className="font-display text-4xl text-white hover:text-gold transition-colors"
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
