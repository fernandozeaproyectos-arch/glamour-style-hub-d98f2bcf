import { Link } from "@tanstack/react-router";

const footerLinks = [
  {
    title: "Secciones",
    links: [
      { to: "/tendencias", label: "Tendencias" },
      { to: "/belleza", label: "Belleza" },
      { to: "/estilo", label: "Estilo" },
    ],
  },
  {
    title: "Legal",
    links: [
      { to: "/", label: "Privacidad" },
      { to: "/", label: "Términos" },
      { to: "/", label: "Cookies" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="border-t border-border bg-noir-light">
      <div className="mx-auto max-w-7xl px-6 py-16">
        <div className="grid gap-12 md:grid-cols-3">
          <div>
            <Link to="/" className="font-display text-2xl tracking-wide text-gold">
              Glamour y Estilo
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted-foreground">
              Tu revista digital de referencia para moda, belleza y estilo de vida.
            </p>
          </div>

          {footerLinks.map((group) => (
            <div key={group.title}>
              <h3 className="font-display text-sm tracking-wider text-foreground">
                {group.title}
              </h3>
              <ul className="mt-4 flex flex-col gap-3">
                {group.links.map((link) => (
                  <li key={link.label}>
                    <Link
                      to={link.to}
                      className="text-sm text-muted-foreground transition-colors hover:text-gold"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 border-t border-border pt-8 text-center text-xs text-muted-foreground">
          &copy; {new Date().getFullYear()} Glamour y Estilo. Todos los derechos reservados.
        </div>
      </div>
    </footer>
  );
}
