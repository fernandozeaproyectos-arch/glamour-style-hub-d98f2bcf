import { Mail } from "lucide-react";
import { useState } from "react";
import { subscribeToNewsletter } from "@/lib/newsletter.functions";

export function NewsletterPremium({ source = "home" }: { source?: string }) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!email.includes("@") || pending) return;
    setPending(true);
    try {
      const result = await subscribeToNewsletter({ data: { email, source } });
      setMessage(result.message);
      setSent(result.ok);
    } catch {
      setMessage("No pudimos registrar tu correo. Inténtalo de nuevo.");
    } finally {
      setPending(false);
    }
  }


  return (
    <section className="relative overflow-hidden bg-ink text-white py-16 sm:py-20">
      {/* Decorative ampersand */}
      <div aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <span className="font-display italic text-[280px] sm:text-[360px] leading-none text-white/[0.04] select-none">
          &amp;
        </span>
      </div>

      <div className="relative mx-auto max-w-[1400px] px-5 sm:px-8">
        <div className="grid lg:grid-cols-[1fr_1.1fr] gap-10 items-center">
          <div>
            <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl leading-[1.05] tracking-[-0.01em] text-white">
              SÉ PARTE DEL<br/>
              MUNDO DEL <span style={{ color: 'var(--gold)' }}>GLAMOUR</span>
            </h2>
            <p className="mt-5 text-sm text-white/65 max-w-md leading-relaxed">
              Recibe las historias más exclusivas, tendencias{" "}<br className="hidden sm:block"/>
              y noticias directamente en tu correo.
            </p>
          </div>

          {sent ? (
            <div className="border border-gold/40 rounded-md p-6 bg-white/5">
              <p className="font-display text-2xl text-white">¡Bienvenida a bordo!</p>
              <p className="mt-2 text-sm text-white/70">{message || "Pronto recibirás nuestra próxima edición."}</p>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="flex flex-col sm:flex-row gap-0 w-full">
              <div className="flex items-center gap-3 flex-1 bg-white/5 border border-white/15 px-5 py-4">
                <Mail size={16} className="text-white/50 shrink-0" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Tu correo electrónico"
                  aria-label="Tu correo electrónico"
                  className="flex-1 bg-transparent text-sm text-white placeholder:text-white/45 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={pending}
                className="px-8 py-4 text-[11px] font-semibold uppercase tracking-[0.24em] text-ink transition-colors hover:brightness-110 disabled:opacity-60"
                style={{ background: 'var(--gold)' }}
              >
                {pending ? "Enviando…" : "Suscribirme"}
              </button>
            </form>
          )}
          {!sent && message && <p className="mt-3 text-xs text-white/70">{message}</p>}

        </div>
      </div>
    </section>
  );
}
