import { Link } from "@tanstack/react-router";
import { Instagram, Facebook, Twitter, Youtube } from "lucide-react";
import logo from "@/assets/logo-glamour-estilo.png";

export function SiteFooter() {
  return (
    <footer className="bg-ink text-primary-foreground mt-24">
      <div className="mx-auto max-w-7xl px-4 py-16">
        <div className="grid gap-12 md:grid-cols-4">
          <div className="md:col-span-2">
            <img src={logo} alt="Glamour & Estilo" className="h-20 w-auto" />
            <p className="mt-4 font-serif-editorial text-lg text-white/70 max-w-md leading-relaxed">
              El portal definitivo de moda, belleza, celebridades, glamour y turismo de lujo.
              Cada día, las historias que definen el estilo.
            </p>
            <div className="mt-6 flex gap-4">
              {[
                { icon: Instagram, href: "https://www.instagram.com/glamouryestilo.official/", label: "Instagram" },
                { icon: Facebook, href: "#", label: "Facebook" },
                { icon: Twitter, href: "#", label: "Twitter" },
                { icon: Youtube, href: "#", label: "YouTube" },
              ].map(({ icon: Icon, href, label }) => (
                <a
                  key={label} href={href} target="_blank" rel="noopener noreferrer"
                  aria-label={label}
                  className="h-10 w-10 grid place-items-center border border-white/20 hover:border-gold hover:text-gold transition-colors"
                >
                  <Icon size={16} />
                </a>
              ))}
            </div>
          </div>

          <div>
            <h4 className="eyebrow mb-4">Secciones</h4>
            <ul className="space-y-2 text-sm text-white/75">
              {["moda", "belleza", "celebridades", "glamour", "turismo"].map((s) => (
                <li key={s}>
                  <Link to="/$category" params={{ category: s }} className="hover:text-gold capitalize">
                    {s}
                  </Link>
                </li>
              ))}
              <li>
                <Link to="/personalidades" className="hover:text-gold">Personalidades</Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="eyebrow mb-4">Glamour & Estilo</h4>
            <ul className="space-y-2 text-sm text-white/75">
              <li><Link to="/" className="hover:text-gold">Inicio</Link></li>
              <li><Link to="/buscar" className="hover:text-gold">Buscar</Link></li>
              <li><a href="/feed.xml" className="hover:text-gold">RSS</a></li>
              <li><a href="/sitemap.xml" className="hover:text-gold">Sitemap</a></li>
            </ul>
          </div>
        </div>

        <div className="divider-gold my-10 opacity-50" />

        <div className="flex flex-col sm:flex-row justify-between gap-4 text-xs text-white/50">
          <p>© {new Date().getFullYear()} Glamour & Estilo · Todos los derechos reservados</p>
          <p>Celebridades · Moda · Belleza</p>
        </div>
      </div>
    </footer>
  );
}
