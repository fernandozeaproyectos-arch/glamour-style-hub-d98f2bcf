import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { Check } from "lucide-react";

export const Route = createFileRoute("/talento/gracias")({
  head: () => ({
    meta: [
      { title: "Gracias · Directorio de Talento Glamour & Estilo" },
      { name: "robots", content: "noindex" },
      { property: "og:image", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/b3Z8moyjIvOo6jtHPVmhPjrJ5sm1/social-images/social-1779997664077-WhatsApp_Image_2026-05-27_at_12.48.08_AM.webp" },
      { property: "og:image:secure_url", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/b3Z8moyjIvOo6jtHPVmhPjrJ5sm1/social-images/social-1779997664077-WhatsApp_Image_2026-05-27_at_12.48.08_AM.webp" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: "Glamour & Estilo" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/b3Z8moyjIvOo6jtHPVmhPjrJ5sm1/social-images/social-1779997664077-WhatsApp_Image_2026-05-27_at_12.48.08_AM.webp" },
    ],
  }),
  component: ThanksPage,
});

function ThanksPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SiteHeader />
      <main className="flex-1 grid place-items-center px-4 py-24 text-center">
        <div className="max-w-2xl">
          <div className="mx-auto w-20 h-20 grid place-items-center rounded-full bg-gold/15 text-gold">
            <Check size={36} strokeWidth={1.4} />
          </div>
          <span className="eyebrow mt-8 block">Perfil recibido</span>
          <h1 className="mt-3 font-display text-4xl sm:text-6xl text-gold">¡Gracias por registrarte!</h1>
          <div className="divider-gold w-32 mx-auto my-8" />
          <p className="font-serif-editorial text-xl leading-relaxed">
            Tu perfil ha sido recibido correctamente y será evaluado por nuestro equipo editorial y de vinculación profesional.
          </p>
          <p className="mt-4 font-serif-editorial text-lg text-muted-foreground">
            En caso de existir una oportunidad compatible con tu perfil, te contactaremos por los medios proporcionados.
          </p>
          <p className="mt-8 font-display text-2xl text-gold">
            Bienvenida al Directorio de Talento Glamour & Estilo.
          </p>
          <Link
            to="/"
            className="inline-block mt-10 px-10 py-3 bg-ink text-primary-foreground hover:bg-gold hover:text-ink transition-colors text-xs uppercase tracking-[0.22em]"
          >
            Volver al inicio
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
