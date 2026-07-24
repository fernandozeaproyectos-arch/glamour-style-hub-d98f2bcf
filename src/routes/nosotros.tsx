import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { absoluteRouteUrl } from "@/lib/seo";

export const Route = createFileRoute("/nosotros")({
  head: () => ({
    meta: [
      { title: "Quiénes Somos · Glamour & Estilo" },
      { name: "description", content: "Glamour & Estilo es un medio editorial independiente en español dedicado a moda, belleza, celebridades, certámenes y turismo de lujo." },
      { property: "og:title", content: "Quiénes Somos · Glamour & Estilo" },
      { property: "og:description", content: "Medio editorial independiente en español: moda, belleza, celebridades y certámenes." },
      { property: "og:url", content: absoluteRouteUrl("/nosotros") },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/b3Z8moyjIvOo6jtHPVmhPjrJ5sm1/social-images/social-1779997664077-WhatsApp_Image_2026-05-27_at_12.48.08_AM.webp" },
      { property: "og:image:secure_url", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/b3Z8moyjIvOo6jtHPVmhPjrJ5sm1/social-images/social-1779997664077-WhatsApp_Image_2026-05-27_at_12.48.08_AM.webp" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: "Glamour & Estilo" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/b3Z8moyjIvOo6jtHPVmhPjrJ5sm1/social-images/social-1779997664077-WhatsApp_Image_2026-05-27_at_12.48.08_AM.webp" },
    ],
    links: [{ rel: "canonical", href: absoluteRouteUrl("/nosotros") }],
  }),
  component: AboutPage,
});

function AboutPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SiteHeader />
      <main className="flex-1 mx-auto max-w-3xl px-4 py-20">
        <span className="eyebrow">Sobre nosotros</span>
        <h1 className="mt-3 font-display text-4xl sm:text-5xl text-gold">Quiénes Somos</h1>
        <div className="divider-gold w-32 my-8" />
        <div className="article-prose">
          <p>
            <strong>Glamour & Estilo</strong> es un medio editorial independiente en
            español dedicado a la cobertura diaria de moda, belleza, celebridades,
            certámenes internacionales de belleza, glamour y turismo de lujo. Nuestro
            propósito es contar las historias que definen el estilo contemporáneo con
            rigor periodístico, mirada estética y respeto por las protagonistas.
          </p>

          <h2>Nuestra misión</h2>
          <p>
            Elevar la conversación sobre moda y belleza en el mundo hispanohablante,
            dando voz a las modelos latinoamericanas, las diseñadoras emergentes y las
            personalidades que están dando forma a la nueva cultura del lujo. El 90%
            de nuestra cobertura se enfoca en talento latinoamericano.
          </p>

          <h2>Nuestro equipo</h2>
          <p>
            Trabajamos con un equipo editorial reducido y una red de colaboradoras
            especializadas en cada una de nuestras verticales. Toda pieza publicada
            pasa por revisión editorial antes de aparecer en el sitio.
          </p>

          <h2>Nuestra sede</h2>
          <p>
            Glamour & Estilo opera desde América Latina con cobertura para México,
            Estados Unidos, Colombia, Venezuela, Ecuador, Perú, Argentina, Brasil y
            el resto de la región.
          </p>

          <h2>Contacto</h2>
          <p>
            Escríbenos a <a href="mailto:contacto@glamouryestilo.com">contacto@glamouryestilo.com</a>{" "}
            o visita nuestra <a href="/contacto">página de contacto</a>.
          </p>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
