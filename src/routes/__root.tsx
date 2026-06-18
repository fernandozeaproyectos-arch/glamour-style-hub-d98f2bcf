import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet, createRootRouteWithContext, useRouter,
  HeadContent, Scripts,
} from "@tanstack/react-router";
import appCss from "../styles.css?url";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { LanguageToggle } from "@/components/LanguageToggle";

function NotFoundComponent() {
  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <main className="flex-1 grid place-items-center px-4 py-24 text-center">
        <div>
          <span className="eyebrow">Error 404</span>
          <h1 className="mt-4 font-display text-6xl">Página no encontrada</h1>
          <p className="mt-4 font-serif-editorial text-lg text-muted-foreground">
            La historia que buscas no está disponible.
          </p>
          <a href="/" className="inline-block mt-8 px-8 py-3 bg-ink text-primary-foreground hover:bg-gold hover:text-ink transition-colors text-sm uppercase tracking-widest">
            Volver al inicio
          </a>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <main className="flex-1 grid place-items-center px-4 py-24 text-center">
        <div>
          <span className="eyebrow">Ups</span>
          <h1 className="mt-4 font-display text-5xl">Algo salió mal</h1>
          <p className="mt-4 font-serif-editorial text-muted-foreground">Intenta recargar la página.</p>
          <button onClick={() => { router.invalidate(); reset(); }}
            className="mt-8 px-8 py-3 bg-ink text-primary-foreground hover:bg-gold hover:text-ink transition-colors text-sm uppercase tracking-widest">
            Reintentar
          </button>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Glamour & Estilo · Moda, Belleza, Celebridades y Glamour" },
      { name: "description", content: "El portal definitivo de moda, belleza, celebridades, glamour y turismo de lujo en español. Las historias que definen el estilo, cada día." },
      { name: "author", content: "Glamour & Estilo" },
      { name: "keywords", content: "moda, belleza, celebridades, glamour, turismo, lujo, tendencias, vogue, fashion, beauty" },
      { property: "og:title", content: "Glamour & Estilo · Moda, Belleza, Celebridades y Glamour" },
      { property: "og:description", content: "El portal definitivo de moda, belleza, celebridades, glamour y turismo de lujo en español. Las historias que definen el estilo, cada día." },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "Glamour & Estilo" },
      { property: "og:locale", content: "es_ES" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:site", content: "@glamouryestilo" },
      { name: "twitter:title", content: "Glamour & Estilo · Moda, Belleza, Celebridades y Glamour" },
      { name: "twitter:description", content: "El portal definitivo de moda, belleza, celebridades, glamour y turismo de lujo en español. Las historias que definen el estilo, cada día." },
      { property: "og:image", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/b3Z8moyjIvOo6jtHPVmhPjrJ5sm1/social-images/social-1779997664077-WhatsApp_Image_2026-05-27_at_12.48.08_AM.webp" },
      { name: "twitter:image", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/b3Z8moyjIvOo6jtHPVmhPjrJ5sm1/social-images/social-1779997664077-WhatsApp_Image_2026-05-27_at_12.48.08_AM.webp" },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Bodoni+Moda:ital,opsz,wght@0,6..96,400;0,6..96,500;0,6..96,600;0,6..96,700;0,6..96,800;0,6..96,900;1,6..96,400;1,6..96,500;1,6..96,700&family=Playfair+Display:ital,wght@0,400;0,500;0,600;0,700;0,800;0,900;1,400;1,700&family=Inter:wght@300;400;500;600;700&family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;0,600;0,700;1,400&display=swap" },
      { rel: "stylesheet", href: appCss },
      { rel: "canonical", href: "/" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <head><HeadContent /></head>
      <body>{children}<Scripts /></body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  return (
    <QueryClientProvider client={queryClient}>
      <Outlet />
      <LanguageToggle />
    </QueryClientProvider>
  );
}
