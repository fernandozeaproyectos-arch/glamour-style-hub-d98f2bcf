import { EDITORIAL_POLICY_VERSION } from "@/lib/v2/ingest/editorial-priority";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import appCss from "../styles.css?url";
import SiteHeader from "@/components/v2/SiteHeader";
import SiteFooter from "@/components/v2/SiteFooter";
import ScrollReveal from "@/components/v2/ScrollReveal";
import { getLayoutData } from "@/lib/v2/public.functions";
import { Toaster } from "@/components/ui/sonner";

import { LdJson, ORG_LD, WEBSITE_LD, DEFAULT_IMAGE } from "@/lib/v2/seo";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  loader: () => getLayoutData(),
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "referrer", content: "no-referrer" },
      { name: "theme-color", content: "#0b0a08" },
      { name: "ge-editorial-policy", content: EDITORIAL_POLICY_VERSION },
      { property: "og:site_name", content: "Glamour & Estilo" },
      { property: "og:image", content: DEFAULT_IMAGE },
      { name: "twitter:image", content: DEFAULT_IMAGE },

      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      {
        rel: "alternate",
        type: "application/rss+xml",
        title: "Glamour & Estilo — noticias",
        href: "/feed.xml",
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400&family=Manrope:wght@400;500;600;700;800&display=swap",
      },
      { rel: "icon", type: "image/png", sizes: "64x64", href: "/favicon.png" },
      {
        rel: "apple-touch-icon",
        type: "image/png",
        sizes: "180x180",
        href: "/apple-touch-icon.png",
      },
      { rel: "icon", type: "image/x-icon", href: "/favicon.ico" },
    ],
  }),
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootComponent() {
  const { categories } = Route.useLoaderData();
  const { queryClient } = Route.useRouteContext();
  return (
    <html lang="es">
      <head>
        <HeadContent />
      </head>
      <body>
        <QueryClientProvider client={queryClient}>
          <LdJson data={[ORG_LD, WEBSITE_LD]} />
          <SiteHeader categories={categories} />
          <div className="page-enter">
            <Outlet />
          </div>
          <SiteFooter categories={categories} />
          <ScrollReveal />
          <Toaster />
        </QueryClientProvider>
        <Scripts />
      </body>
    </html>
  );
}

function NotFoundComponent() {
  return (
    <main className="grid place-items-center px-4 py-32 text-center min-h-[60vh]">
      <div>
        <meta name="robots" content="noindex, follow" />
        <title>Página no encontrada — Glamour &amp; Estilo</title>
        <span className="tiny-caps text-gold">Error 404</span>
        <h1 className="mt-4 serif text-6xl">Página no encontrada</h1>
        <p className="mt-4 text-lg text-muted">La historia que buscas no está disponible.</p>
        <a
          href="/"
          className="inline-block mt-8 px-8 py-3 border border-line-gold text-gold text-sm uppercase tracking-widest hover:bg-gold hover:text-ink transition-colors"
        >
          Volver al inicio
        </a>
      </div>
    </main>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  return (
    <main className="grid place-items-center px-4 py-32 text-center min-h-[60vh]">
      <div>
        <span className="tiny-caps text-gold">Ups</span>
        <h1 className="mt-4 serif text-5xl">Algo salió mal</h1>
        <p className="mt-4 text-muted">Intenta recargar la página.</p>
        <button
          onClick={() => {
            router.invalidate();
            reset();
          }}
          className="mt-8 px-8 py-3 border border-line-gold text-gold text-sm uppercase tracking-widest hover:bg-gold hover:text-ink transition-colors"
        >
          Reintentar
        </button>
      </div>
    </main>
  );
}
