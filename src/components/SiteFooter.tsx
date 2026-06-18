import { Link } from "@tanstack/react-router";
import { Instagram, Facebook, Music2, Youtube, Twitter } from "lucide-react";
import logoAsset from "@/assets/logo-glamour-estilo.png.asset.json";

const COL1 = [
  { label: "Moda", category: "moda" },
  { label: "Belleza", category: "belleza" },
  { label: "Certámenes", category: "certamenes" },
  { label: "Glamour", category: "glamour" },
  { label: "Turismo", category: "turismo" },
  { label: "Personalidades", to: "/personalidades" as const },
];

type Col2Item =
  | { label: string; q: string }
  | { label: string; to: "/personalidades" | "/talento" };

const COL2: Col2Item[] = [
  { label: "Miss Universe", q: "miss universe" },
  { label: "Miss Grand", q: "miss grand" },
  { label: "Miss International", q: "miss international" },
  { label: "Personalidades", to: "/personalidades" },
  { label: "Talento", to: "/talento" },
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
              <img src={logoAsset.url} alt="Glamour & Estilo" className="h-20 sm:h-24 w-auto" />
            </Link>
          </div>

          <div className="md:col-span-2">
            <h4 className="text-[10px] uppercase tracking-[0.28em] mb-4" style={{ color: 'var(--gold)' }}>Secciones</h4>
            <ul className="space-y-2.5 text-[12px] text-white/80">
              {COL1.map((c) => (
                <li key={c.label}>
                  {"to" in c ? (
                    <Link to={c.to} className="hover:text-gold transition-colors uppercase tracking-[0.06em]">
                      {c.label}
                    </Link>
                  ) : (
                    <Link to="/$category" params={{ category: c.category }} className="hover:text-gold transition-colors uppercase tracking-[0.06em]">
                      {c.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-2">
            <h4 className="text-[10px] uppercase tracking-[0.28em] mb-4" style={{ color: 'var(--gold)' }}>Explorar</h4>
            <ul className="space-y-2.5 text-[12px] text-white/80">
              {COL2.map((c) => (
                <li key={c.label}>
                  {"to" in c ? (
                    <Link to={c.to} className="hover:text-gold transition-colors uppercase tracking-[0.06em]">
                      {c.label}
                    </Link>
                  ) : (
                    <Link to="/buscar" search={{ q: c.q }} className="hover:text-gold transition-colors uppercase tracking-[0.06em]">
                      {c.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-3">
            <h4 className="text-[10px] uppercase tracking-[0.28em] mb-4" style={{ color: 'var(--gold)' }}>Información</h4>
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
