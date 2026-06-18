import { Mail, ArrowRight } from "lucide-react";
import { useState } from "react";

export function NewsletterPremium() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);

  return (
    <section className="relative overflow-hidden bg-ivory py-24 sm:py-32">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[120%] aspect-square rounded-full bg-gradient-to-br from-gold/8 via-transparent to-transparent blur-3xl" />
      </div>

      <div className="relative mx-auto max-w-3xl px-6 text-center">
        <span className="inline-flex items-center gap-2 eyebrow">
          <Mail size={14} /> Newsletter Premium
        </span>
        <h2 className="mt-6 font-display font-medium text-5xl sm:text-6xl lg:text-7xl tracking-[-0.02em] text-ink leading-[1.02]">
          La <span className="italic text-gold-deep">revista</span><br />
          en tu inbox
        </h2>
        <p className="mt-6 font-display italic text-xl text-muted-foreground max-w-xl mx-auto">
          Recibe cada semana lo mejor de la moda, belleza, certámenes y celebridades.
          Editado a mano, cero spam.
        </p>

        {sent ? (
          <div className="mt-10 mx-auto max-w-md rounded-2xl border border-gold/40 bg-white p-6 shadow-[var(--shadow-card)]">
            <p className="font-display text-2xl text-ink">¡Bienvenida a bordo!</p>
            <p className="mt-2 font-display italic text-muted-foreground">
              Te escribiremos pronto desde nuestra redacción.
            </p>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (email.includes("@")) setSent(true);
            }}
            className="mt-10 mx-auto max-w-lg flex flex-col sm:flex-row gap-3 p-2 sm:rounded-full bg-white border border-border shadow-[var(--shadow-soft)] sm:items-center"
          >
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@correo.com"
              className="flex-1 bg-transparent px-5 py-3 text-base placeholder:text-muted-foreground focus:outline-none rounded-full"
            />
            <button
              type="submit"
              className="btn-solid justify-center"
            >
              Suscribirme <ArrowRight size={14} />
            </button>
          </form>
        )}

        <p className="mt-5 text-xs text-muted-foreground tracking-wide">
          Al suscribirte aceptas nuestra política de privacidad.
        </p>
      </div>
    </section>
  );
}
