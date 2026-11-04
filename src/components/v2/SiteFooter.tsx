import { Link } from "@tanstack/react-router";
import type { Category } from "@/lib/v2/types";

export default function SiteFooter({ categories = [] }: { categories?: Category[] }) {
  return (
    <footer
      className={`print:hidden border-t border-line pt-14 bg-[linear-gradient(180deg,transparent,rgba(212,175,55,0.04))]`}
    >
      <div className="mx-auto w-[92%] max-w-[1240px] grid md:grid-cols-[1.5fr_1fr_1fr_1fr] gap-10 pb-12">
        <div>
          <Link to="/" className="inline-block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo-glamour-estilo.png"
              alt="Glamour & Estilo — Celebridades · Moda · Belleza"
              className="h-16 w-auto"
            />
          </Link>
          <p className="mt-4 text-muted text-[13px] leading-relaxed max-w-[30ch]">
            Portal premium de celebridades, moda y belleza. Cobertura de reinados y eventos con
            redacción propia y estándares periodísticos.
          </p>
        </div>
        <div>
          <div className="tiny-caps text-gold font-bold mb-4">Secciones</div>
          <ul className="space-y-2">
            {categories.map((c) => (
              <li key={c.id}>
                <Link
                  to="/categorias/$slug"
                  params={{ slug: c.slug }}
                  className="text-muted text-[13px] hover:text-gold-hi"
                >
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <div className="tiny-caps text-gold font-bold mb-4">Agenda</div>
          <ul className="space-y-2">
            <li>
              <Link
                to="/agenda"
                search={{ pais: "MX" }}
                className="text-muted text-[13px] hover:text-gold-hi"
              >
                México
              </Link>
            </li>
            <li>
              <Link
                to="/agenda"
                search={{ pais: "US" }}
                className="text-muted text-[13px] hover:text-gold-hi"
              >
                Estados Unidos
              </Link>
            </li>
            <li>
              <Link
                to="/agenda"
                search={{ pais: "CO" }}
                className="text-muted text-[13px] hover:text-gold-hi"
              >
                Colombia
              </Link>
            </li>
            <li>
              <Link
                to="/agenda"
                search={{ pais: "" }}
                className="text-muted text-[13px] hover:text-gold-hi"
              >
                Internacional
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <div className="tiny-caps text-gold font-bold mb-4">Portal</div>
          <ul className="space-y-2">
            <li>
              <Link
                to="/agenda"
                search={{ pais: "" }}
                className="text-muted text-[13px] hover:text-gold-hi"
              >
                Eventos
              </Link>
            </li>
            <li>
              <a href="/modelos" className="text-muted text-[13px] hover:text-gold-hi">
                Agencia de modelos
              </a>
            </li>
            <li>
              <a href="/admin" className="text-muted text-[13px] hover:text-gold-hi">
                Admin
              </a>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line">
        <div className="mx-auto w-[92%] max-w-[1240px] py-5 flex text-[11px] text-faint tracking-wide">
          <span>
            © {new Date().getFullYear()} Glamour &amp; Estilo. Todos los derechos reservados.
          </span>
        </div>
      </div>
    </footer>
  );
}
