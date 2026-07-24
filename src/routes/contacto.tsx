import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { absoluteRouteUrl } from "@/lib/seo";

export const Route = createFileRoute("/contacto")({
  head: () => ({
    meta: [
      { title: "Contacto · Glamour & Estilo" },
      { name: "description", content: "Contacta al equipo editorial de Glamour & Estilo. Prensa, publicidad, colaboraciones y correcciones editoriales." },
      { property: "og:title", content: "Contacto · Glamour & Estilo" },
      { property: "og:description", content: "Prensa, publicidad, colaboraciones y correcciones editoriales." },
      { property: "og:url", content: absoluteRouteUrl("/contacto") },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/b3Z8moyjIvOo6jtHPVmhPjrJ5sm1/social-images/social-1779997664077-WhatsApp_Image_2026-05-27_at_12.48.08_AM.webp" },
      { property: "og:image:secure_url", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/b3Z8moyjIvOo6jtHPVmhPjrJ5sm1/social-images/social-1779997664077-WhatsApp_Image_2026-05-27_at_12.48.08_AM.webp" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: "Glamour & Estilo" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/b3Z8moyjIvOo6jtHPVmhPjrJ5sm1/social-images/social-1779997664077-WhatsApp_Image_2026-05-27_at_12.48.08_AM.webp" },
    ],
    links: [{ rel: "canonical", href: absoluteRouteUrl("/contacto") }],
  }),
  component: ContactPage,
});

function ContactPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SiteHeader />
      <main className="flex-1 mx-auto max-w-3xl px-4 py-20">
        <span className="eyebrow">Escríbenos</span>
        <h1 className="mt-3 font-display text-4xl sm:text-5xl text-gold">Contacto</h1>
        <div className="divider-gold w-32 my-8" />
        <div className="article-prose">
          <p>
            Estamos disponibles para prensa, publicidad, colaboraciones editoriales,
            propuestas de perfiles y correcciones. Escríbenos y responderemos en un
            plazo máximo de 48 horas hábiles.
          </p>

          <h2>Redacción</h2>
          <p>
            <a href="mailto:contacto@glamouryestilo.com">contacto@glamouryestilo.com</a>
          </p>

          <h2>Correcciones editoriales</h2>
          <p>
            Si detectas un error factual en alguna de nuestras notas, escríbenos a{" "}
            <a href="mailto:contacto@glamouryestilo.com">contacto@glamouryestilo.com</a>{" "}
            con el enlace del artículo y la información correcta. Verificamos y
            actualizamos en menos de 24 horas.
          </p>

          <h2>Publicidad y marcas</h2>
          <p>
            Consulta nuestro{" "}
            <a href="/media-kit">Media Kit</a> con datos de audiencia y tarifas, o
            escríbenos directamente.
          </p>

          <h2>Redes sociales</h2>
          <p>
            Instagram:{" "}
            <a href="https://www.instagram.com/glamouryestilo.official/" target="_blank" rel="noopener noreferrer">
              @glamouryestilo.official
            </a>
          </p>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
