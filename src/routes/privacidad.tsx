import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

export const Route = createFileRoute("/privacidad")({
  head: () => ({
    meta: [
      { title: "Aviso de Privacidad · Glamour & Estilo" },
      { name: "description", content: "Aviso de privacidad y protección de datos personales de Glamour & Estilo." },
      { property: "og:image", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/b3Z8moyjIvOo6jtHPVmhPjrJ5sm1/social-images/social-1779997664077-WhatsApp_Image_2026-05-27_at_12.48.08_AM.webp" },
      { property: "og:image:secure_url", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/b3Z8moyjIvOo6jtHPVmhPjrJ5sm1/social-images/social-1779997664077-WhatsApp_Image_2026-05-27_at_12.48.08_AM.webp" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: "Glamour & Estilo" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/b3Z8moyjIvOo6jtHPVmhPjrJ5sm1/social-images/social-1779997664077-WhatsApp_Image_2026-05-27_at_12.48.08_AM.webp" },
    ],
  }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SiteHeader />
      <main className="flex-1 mx-auto max-w-3xl px-4 py-20">
        <span className="eyebrow">Legal</span>
        <h1 className="mt-3 font-display text-4xl sm:text-5xl text-gold">Aviso de Privacidad</h1>
        <div className="divider-gold w-32 my-8" />
        <div className="article-prose">
          <p>
            En Glamour & Estilo respetamos y protegemos la privacidad de las personas que comparten su información profesional con nosotros. La información proporcionada a través del Directorio de Talento será utilizada exclusivamente para fines de evaluación profesional, vinculación con oportunidades laborales y proyectos desarrollados por Glamour & Estilo.
          </p>
          <h2>Finalidad del tratamiento</h2>
          <p>
            Los datos personales y profesionales recabados se emplean para integrar el Directorio de Talento, evaluar perfiles, contactar a las participantes ante oportunidades compatibles y desarrollar proyectos editoriales, comerciales y publicitarios.
          </p>
          <h2>Confidencialidad</h2>
          <p>
            No compartimos información personal sensible con terceros sin autorización expresa de la participante. Cualquier vinculación con marcas, agencias u organizadores se realiza previa comunicación con la persona interesada.
          </p>
          <h2>Derechos ARCO</h2>
          <p>
            Toda participante puede solicitar el acceso, rectificación, cancelación u oposición al tratamiento de sus datos personales escribiendo a la dirección de contacto de Glamour & Estilo.
          </p>
          <h2>Seguridad</h2>
          <p>
            La información se almacena en infraestructura segura con cifrado en tránsito y en reposo, y solo el equipo autorizado puede consultarla.
          </p>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
