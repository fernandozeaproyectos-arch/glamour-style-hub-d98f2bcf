import { Link } from "@tanstack/react-router";
import { Instagram, Facebook, Twitter, Youtube } from "lucide-react";

export function SiteFooter() {
  return (
    <footer className="bg-ink text-primary-foreground">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-16">
        <div className="grid gap-12 md:grid-cols-12 items-start">
          <div className="md:col-span-5">
            <span className="font-display text-3xl tracking-[0.04em]">
              Glamour <span className="italic text-gold">&amp;</span> Estilo
            </span>
            <p className="mt-5 font-display italic text-lg text-white/65 max-w-md leading-relaxed">
              Moda · Belleza · Celebridades · Lifestyle. La revista digital que define el estilo.
            </p>
          </div>

          <div className="md:col-span-3">
            <h4 className="eyebrow !text-gold-bright mb-5">Secciones</h4>
            <ul className="space-y-2.5 text-sm text-white/75">
              {[
                { slug: "moda", label: "Fashion" },
                { slug: "belleza", label: "Beauty" },
                { slug: "celebridades", label: "Celebridades" },
                { slug: "glamour", label: "Lifestyle" },
                { slug: "turismo", label: "Travel" },
              ].map((s) => (
                <li key={s.slug}>
                  <Link to="/$category" params={{ category: s.slug }} className="hover:text-gold transition-colors">
                    {s.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link to="/personalidades" className="hover:text-gold transition-colors">Personalidades</Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <h4 className="eyebrow !text-gold-bright mb-5">Sobre</h4>
            <ul className="space-y-2.5 text-sm text-white/75">
              <li><Link to="/buscar" className="hover:text-gold transition-colors">Buscar</Link></li>
              <li><Link to="/privacidad" className="hover:text-gold transition-colors">Privacidad</Link></li>
              <li><a href="/feed.xml" className="hover:text-gold transition-colors">RSS</a></li>
              <li><a href="/sitemap.xml" className="hover:text-gold transition-colors">Sitemap</a></li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <h4 className="eyebrow !text-gold-bright mb-5">Social</h4>
            <div className="flex gap-3">
              {[
                { icon: Instagram, href: "https://www.instagram.com/glamouryestilo.official/", label: "Instagram" },
                { icon: Facebook, href: "#", label: "Facebook" },
                { icon: Twitter, href: "#", label: "Twitter" },
                { icon: Youtube, href: "#", label: "YouTube" },
              ].map(({ icon: Icon, href, label }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="h-10 w-10 grid place-items-center rounded-full border border-white/15 hover:border-gold hover:text-gold transition-colors"
                >
                  <Icon size={15} />
                </a>
              ))}
            </div>
          </div>
        </div>

        <div className="divider-gold my-12 opacity-40" />

        <div className="flex flex-col sm:flex-row justify-between gap-4 text-xs text-white/45 tracking-wide">
          <p>© {new Date().getFullYear()} Glamour & Estilo · Todos los derechos reservados</p>
          <p className="uppercase tracking-[0.28em]">Edición digital · es-ES</p>
        </div>
      </div>
    </footer>
  );
}
