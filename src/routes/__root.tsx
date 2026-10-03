import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet, createRootRouteWithContext, useRouter,
  HeadContent, Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import appCss from "../styles.css?url";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { LanguageToggle } from "@/components/LanguageToggle";
import { Toaster } from "@/components/ui/sonner";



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

function ErrorComponent({ error, reset }: ErrorComponentProps) {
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

const ORG_JSONLD = {
  "@context": "https://schema.org",
  "@type": "NewsMediaOrganization",
  name: "Glamour & Estilo",
  alternateName: "Glamour y Estilo",
  url: "https://glamouryestilo.com",
  logo: {
    "@type": "ImageObject",
    url: "https://glamouryestilo.com/__l5e/assets-v1/3a9433c9-4297-4aa6-9fa9-4c5180a5dc15/logo-square.png",
    width: 512,
    height: 512,
  },
  inLanguage: "es",
  description: "Portal editorial de moda, belleza, celebridades, certámenes, glamour y turismo de lujo en español.",
  foundingDate: "2026",
  sameAs: [
    "https://www.instagram.com/glamouryestilo.official/",
  ],
  contactPoint: [{
    "@type": "ContactPoint",
    contactType: "editorial",
    email: "contacto@glamouryestilo.com",
    availableLanguage: ["Spanish", "English"],
  }],
};

const WEBSITE_JSONLD = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Glamour & Estilo",
  url: "https://glamouryestilo.com",
  inLanguage: "es",
  potentialAction: {
    "@type": "SearchAction",
    target: "https://glamouryestilo.com/buscar?q={search_term_string}",
    "query-input": "required name=search_term_string",
  },
};

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "google-site-verification", content: "kKf9hBKAo36dT6RbbVZqc79rE5a9NvV1WqbOD6BQNbk" },
      // Requisito clave para aparecer en Google Discover: permite miniaturas grandes.
      { name: "robots", content: "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" },
      { name: "googlebot", content: "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" },
      { title: "Glamour & Estilo · Moda, Belleza, Celebridades y Glamour" },
      { name: "description", content: "El portal definitivo de moda, belleza, celebridades, glamour y turismo de lujo en español. Las historias que definen el estilo, cada día." },
      { name: "author", content: "Glamour & Estilo" },
      { name: "publisher", content: "Glamour & Estilo" },
      { name: "keywords", content: "moda, belleza, celebridades, glamour, turismo, lujo, tendencias, vogue, fashion, beauty" },
      { property: "og:title", content: "Glamour & Estilo · Moda, Belleza, Celebridades y Glamour" },
      { property: "og:description", content: "El portal definitivo de moda, belleza, celebridades, glamour y turismo de lujo en español. Las historias que definen el estilo, cada día." },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "Glamour & Estilo" },
      { property: "og:locale", content: "es_ES" },
      { property: "og:image", content: "https://glamouryestilo.com/api/public/og/home.jpg" },
      { property: "og:image:secure_url", content: "https://glamouryestilo.com/api/public/og/home.jpg" },
        { property: "og:image:type", content: "image/jpeg" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: "Glamour & Estilo" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:site", content: "@glamouryestilo" },
      { name: "twitter:title", content: "Glamour & Estilo · Moda, Belleza, Celebridades y Glamour" },
      { name: "twitter:description", content: "El portal definitivo de moda, belleza, celebridades, glamour y turismo de lujo en español. Las historias que definen el estilo, cada día." },
      { name: "twitter:image", content: "https://glamouryestilo.com/api/public/og/home.jpg" },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,500;0,600;0,700;0,800;0,900;1,400;1,500;1,700&family=Manrope:wght@300;400;500;600;700;800&family=Inter:wght@300;400;500;600;700&display=swap" },
      { rel: "stylesheet", href: appCss },
      { rel: "icon", type: "image/png", href: "/favicon.png" },
      { rel: "apple-touch-icon", href: "/favicon.png" },
      { rel: "alternate", type: "application/rss+xml", title: "Glamour & Estilo - RSS", href: "https://glamouryestilo.com/feed.xml" },
    ],
    scripts: [
      { type: "application/ld+json", children: JSON.stringify(ORG_JSONLD) },
      { type: "application/ld+json", children: JSON.stringify(WEBSITE_JSONLD) },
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
      <Toaster richColors position="top-right" />
      <LanguageToggle />
    </QueryClientProvider>
  );
}
