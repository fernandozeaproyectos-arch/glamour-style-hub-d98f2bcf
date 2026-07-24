import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { TalentForm } from "@/components/talent/TalentForm";
import {
  Sparkles, Camera, Briefcase, Award, Users, Mic, Globe, Star,
} from "lucide-react";

export const Route = createFileRoute("/talento")({
  head: () => ({
    meta: [
      { title: "Directorio de Talento · Glamour & Estilo" },
      { name: "description", content: "Forma parte del Directorio de Talento Glamour y Estilo: modelos, reinas de belleza, conductoras, influencers y personalidades de imagen pública conectando con oportunidades profesionales." },
      { property: "og:title", content: "Directorio de Talento · Glamour & Estilo" },
      { property: "og:description", content: "Conecta tu imagen, talento y experiencia con oportunidades profesionales del sector empresarial, publicitario y de entretenimiento." },
      { property: "og:image", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/b3Z8moyjIvOo6jtHPVmhPjrJ5sm1/social-images/social-1779997664077-WhatsApp_Image_2026-05-27_at_12.48.08_AM.webp" },
      { property: "og:image:secure_url", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/b3Z8moyjIvOo6jtHPVmhPjrJ5sm1/social-images/social-1779997664077-WhatsApp_Image_2026-05-27_at_12.48.08_AM.webp" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: "Glamour & Estilo" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/b3Z8moyjIvOo6jtHPVmhPjrJ5sm1/social-images/social-1779997664077-WhatsApp_Image_2026-05-27_at_12.48.08_AM.webp" },
    ],
  }),
  component: TalentLanding,
});

const BENEFITS = [
  { icon: Sparkles, text: "Mayor visibilidad profesional" },
  { icon: Briefcase, text: "Proyectos empresariales" },
  { icon: Camera, text: "Campañas publicitarias" },
  { icon: Award, text: "Oportunidades con marcas reconocidas" },
  { icon: Star, text: "Convocatorias para eventos especiales" },
  { icon: Users, text: "Vinculación con agencias y organizadores" },
  { icon: Mic, text: "Producciones audiovisuales y digitales" },
  { icon: Globe, text: "Integración al ecosistema Glamour & Estilo" },
];

function TalentLanding() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SiteHeader />
      <main className="flex-1">
        {/* HERO */}
        <section className="bg-ink text-primary-foreground relative overflow-hidden">
          <div className="absolute inset-0 opacity-[0.07]" style={{ backgroundImage: "var(--gradient-gold)" }} />
          <div className="relative mx-auto max-w-5xl px-4 sm:px-6 py-24 sm:py-32 text-center">
            <span className="eyebrow">Casting permanente</span>
            <h1 className="mt-4 font-display text-4xl sm:text-6xl lg:text-7xl text-gold leading-[1.05]">
              Forma Parte del Directorio de Talento Glamour & Estilo
            </h1>
            <div className="divider-gold w-40 mx-auto my-8" />
            <p className="font-serif-editorial text-xl sm:text-2xl text-white/85 max-w-3xl mx-auto leading-relaxed">
              Conecta tu imagen, talento y experiencia con oportunidades profesionales dentro del sector empresarial, comercial, publicitario y de entretenimiento.
            </p>
            <a
              href="#registro"
              className="inline-block mt-10 px-10 py-4 bg-gold text-ink hover:bg-white transition-colors text-xs uppercase tracking-[0.22em] font-semibold"
            >
              Registrarme Ahora
            </a>
          </div>
        </section>

        {/* BENEFITS */}
        <section className="py-20 sm:py-24">
          <div className="mx-auto max-w-6xl px-4">
            <div className="text-center mb-14">
              <span className="eyebrow">Por qué unirte</span>
              <h2 className="mt-3 font-display text-3xl sm:text-5xl text-gold">Una vitrina profesional de prestigio</h2>
            </div>
            <div className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
              {BENEFITS.map(({ icon: Icon, text }) => (
                <div key={text} className="text-center">
                  <div className="mx-auto w-14 h-14 grid place-items-center border border-gold/40 rounded-full text-gold">
                    <Icon size={22} strokeWidth={1.4} />
                  </div>
                  <p className="mt-5 font-serif-editorial text-lg leading-snug">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FORM */}
        <section id="registro" className="bg-secondary py-20 sm:py-24">
          <div className="mx-auto max-w-3xl px-4">
            <div className="text-center mb-12">
              <span className="eyebrow">Registro profesional</span>
              <h2 className="mt-3 font-display text-3xl sm:text-5xl text-gold">Comparte tu perfil</h2>
              <p className="mt-4 font-serif-editorial text-lg text-muted-foreground">
                Información protegida. Solo nuestro equipo editorial y de vinculación tiene acceso.
              </p>
            </div>
            <TalentForm />
            <p className="mt-10 text-center text-xs text-muted-foreground">
              Al enviar tu perfil aceptas el{" "}
              <Link to="/privacidad" className="underline hover:text-gold-deep">Aviso de Privacidad</Link>.
            </p>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
