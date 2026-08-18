import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { confirmNewsletterSubscription } from "@/lib/newsletter.functions";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

export const Route = createFileRoute("/newsletter/confirmar")({
  validateSearch: z.object({ token: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Confirma tu suscripción · Glamour & Estilo" },
      { name: "description", content: "Confirma tu suscripción al boletín semanal de Glamour & Estilo." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Confirma tu suscripción · Glamour & Estilo" },
      { property: "og:description", content: "Confirma tu suscripción al boletín semanal de Glamour & Estilo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ConfirmPage,
});

function ConfirmPage() {
  const { token } = Route.useSearch();
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");

  useEffect(() => {
    if (!token) return setState("error");
    confirmNewsletterSubscription({ data: { token } })
      .then((r) => setState(r.ok ? "ok" : "error"))
      .catch(() => setState("error"));
  }, [token]);

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SiteHeader />
      <main className="flex-1 mx-auto max-w-2xl px-4 py-24 text-center">
        <h1 className="font-display text-4xl">
          {state === "loading" ? "Confirmando…" : state === "ok" ? "Suscripción confirmada" : "No pudimos confirmar"}
        </h1>
        <p className="mt-4 text-muted-foreground">
          {state === "ok"
            ? "Cada semana recibirás la mejor cobertura de moda, certámenes y celebridades."
            : state === "loading"
              ? "Un momento, por favor."
              : "El enlace no es válido o ya caducó. Vuelve a suscribirte desde la portada."}
        </p>
        <Link to="/" className="mt-8 inline-block eyebrow underline">Ir a la portada</Link>
      </main>
      <SiteFooter />
    </div>
  );
}
