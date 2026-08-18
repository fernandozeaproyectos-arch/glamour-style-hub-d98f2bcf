import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { unsubscribeFromNewsletter } from "@/lib/newsletter.functions";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

export const Route = createFileRoute("/newsletter/baja")({
  validateSearch: z.object({ token: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Baja del boletín · Glamour & Estilo" },
      { name: "description", content: "Cancela tu suscripción al boletín de Glamour & Estilo." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Baja del boletín · Glamour & Estilo" },
      { property: "og:description", content: "Cancela tu suscripción al boletín de Glamour & Estilo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: UnsubscribePage,
});

function UnsubscribePage() {
  const { token } = Route.useSearch();
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");

  useEffect(() => {
    if (!token) return setState("error");
    unsubscribeFromNewsletter({ data: { token } })
      .then((r) => setState(r.ok ? "ok" : "error"))
      .catch(() => setState("error"));
  }, [token]);

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SiteHeader />
      <main className="flex-1 mx-auto max-w-2xl px-4 py-24 text-center">
        <h1 className="font-display text-4xl">
          {state === "loading" ? "Procesando…" : state === "ok" ? "Suscripción cancelada" : "Enlace no válido"}
        </h1>
        <p className="mt-4 text-muted-foreground">
          {state === "ok"
            ? "No volverás a recibir el boletín. Puedes suscribirte de nuevo cuando quieras."
            : state === "loading"
              ? "Un momento, por favor."
              : "No encontramos esa suscripción."}
        </p>
        <Link to="/" className="mt-8 inline-block eyebrow underline">Ir a la portada</Link>
      </main>
      <SiteFooter />
    </div>
  );
}
