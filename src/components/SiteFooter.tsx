import { Link } from "@tanstack/react-router";
import { Instagram, Facebook, Music2, Youtube, Twitter } from "lucide-react";

const COL1 = [
  { label: "Fashion", category: "moda" },
  { label: "Beauty", category: "belleza" },
  { label: "Tendencias", category: "moda" },
  { label: "Editorial", category: "celebridades" },
];

const COL2 = [
  { label: "Miss Universe", q: "miss universe" },
  { label: "Miss Grand", q: "miss grand" },
  { label: "Entrevistas", q: "entrevista" },
  { label: "Lifestyle", q: "lifestyle" },
];

const COL3 = [
  { label: "Quiénes Somos", to: "/personalidades" as const },
  { label: "Contacto", to: "/talento" as const },
  { label: "Publicidad", to: "/talento" as const },
  { label: "Términos y Condiciones", to: "/privacidad" as const },
];

export function SiteFooter() {
  return (
    <footer className="bg-ink text-white">
      <div className="mx-auto max-w-[1400px] px-5 sm:px-8 py-14">
        <div className="grid gap-10 md:grid-cols-12 items-start">
          {/* Logo */}
          <div className="md:col-span-3">
            <Link to="/" className="block">
              <span className="font-display text-xl tracking-[0.08em] leading-none">
                GLAMOUR <span className="italic" style={{ color: 'var(--gold)' }}>&amp;</span> ESTILO
              </span>
              <span className="block mt-2 text-[9px] uppercase tracking-[0.3em]" style={{ color: 'var(--gold)' }}>
                Fashion · Beauty · Lifestyle · Queens
              </span>
            </Link>
          </div>

          <div className="md:col-span-2">
            <ul className="space-y-2.5 text-[12px] text-white/80">
              {COL1.map((c) => (
                <li key={c.label}>
                  <Link to="/$category" params={{ category: c.category }} className="hover:text-gold transition-colors uppercase tracking-[0.06em]">
                    {c.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-2">
            <ul className="space-y-2.5 text-[12px] text-white/80">
              {COL2.map((c) => (
                <li key={c.label}>
                  <Link to="/buscar" search={{ q: c.q }} className="hover:text-gold transition-colors uppercase tracking-[0.06em]">
                    {c.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-3">
            <ul className="space-y-2.5 text-[12px] text-white/80">
              {COL3.map((c) => (
                <li key={c.label}>
                  <Link to={c.to} className="hover:text-gold transition-colors uppercase tracking-[0.06em]">
                    {c.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-2">
            <h4 className="text-[10px] uppercase tracking-[0.28em] mb-4" style={{ color: 'var(--gold)' }}>Síguenos</h4>
            <div className="flex gap-3">
              {[
                { icon: Instagram, href: "https://www.instagram.com/glamouryestilo.official/", label: "Instagram" },
                { icon: Facebook, href: "#", label: "Facebook" },
                { icon: Music2, href: "#", label: "TikTok" },
                { icon: Youtube, href: "#", label: "YouTube" },
                { icon: Twitter, href: "#", label: "Twitter" },
              ].map(({ icon: Icon, href, label }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="text-white/70 hover:text-gold transition-colors"
                >
                  <Icon size={16} />
                </a>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-white/10 text-center text-[11px] text-white/50">
          © {new Date().getFullYear()} Glamour & Estilo. Todos los derechos reservados.
        </div>
      </div>
    </footer>
  );
}
