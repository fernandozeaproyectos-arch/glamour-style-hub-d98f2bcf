import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  Download,
  Sparkles,
  Crown,
  Users,
  BarChart3,
  Mail,
  Instagram,
  FileText,
  Globe,
  Star,
  ArrowRight,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { generateMediaKitPdf } from "@/lib/media-kit-pdf";
import logoAsset from "@/assets/logo-glamour-estilo.png.asset.json";

export const Route = createFileRoute("/media-kit")({
  head: () => ({
    meta: [
      { title: "Media Kit 2026 · Glamour & Estilo" },
      {
        name: "description",
        content:
          "Media Kit editorial de Glamour & Estilo — audiencia, formatos publicitarios, tarifas y paquetes a la medida para marcas de moda, belleza, certámenes y lifestyle de lujo.",
      },
      { property: "og:title", content: "Media Kit 2026 · Glamour & Estilo" },
      {
        property: "og:description",
        content: "Publicidad, patrocinios y alianzas editoriales en Glamour & Estilo.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MediaKitPage,
});

const PILLARS = [
  { n: "01", k: "Moda", d: "Colecciones, pasarelas y street style de las capitales." },
  { n: "02", k: "Belleza", d: "Tendencias, skincare y cultura del cuidado." },
  { n: "03", k: "Certámenes", d: "Miss Universe, Grand, Earth, Mundo." },
  { n: "04", k: "Glamour", d: "Alfombras rojas y la vida social de la élite." },
  { n: "05", k: "Turismo", d: "Destinos, hoteles y experiencias de lujo." },
  { n: "06", k: "Gastronomía", d: "Restaurantes, chefs y cultura culinaria de autor." },
  { n: "07", k: "Personalidades", d: "Perfiles y entrevistas editoriales." },
  { n: "08", k: "Talento", d: "Directorio profesional de imagen." },
];

const TARIFAS = [
  {
    letter: "A",
    title: "Contenido patrocinado",
    subtitle: "Producción editorial con etiqueta transparente de patrocinio.",
    head: ["Producto", "Incluye", "Tarifa (USD)"],
    rows: [
      ["Nota / reseña publicada", "Redacción + publicación", "$100 – $200"],
      ["Publirreportaje", "Editorial + etiqueta + difusión en redes", "$250 – $500"],
      ["Cobertura editorial de evento", "Certamen, fashion week, lanzamiento", "$300 – $600"],
      ["Entrevista / perfil", "Producción, edición y publicación", "$250 – $450"],
    ],
  },
  {
    letter: "B",
    title: "Publicidad display",
    subtitle: "Banners visibles en las principales secciones del sitio.",
    head: ["Formato", "Ubicación", "Tarifa (USD)"],
    rows: [
      ["Banner Home", "Página principal", "$300 – $600 /mes"],
      ["Banner de sección", "Moda, Belleza, Certámenes, etc.", "$150 – $300 /mes"],
      ["Banner en artículo", "Dentro de nota", "$100 – $200 /mes"],
    ],
  },
  {
    letter: "C",
    title: "Instagram",
    subtitle: "Difusión en @glamouryestilo.official y newsletter editorial.",
    head: ["Producto", "Tarifa (USD)"],
    rows: [
      ["Post en feed", "$80 – $250"],
      ["Reel patrocinado", "$120 – $350"],
      ["Paquete de 3 stories", "$60 – $150"],
      ["Mención en newsletter", "$100 – $200"],
    ],
  },
  {
    letter: "D",
    title: "Directorio de Talento",
    subtitle: "Planes dirigidos al talento profesional del directorio.",
    head: ["Plan", "Incluye", "Tarifa (USD/mes)"],
    rows: [
      ["Perfil Básico", "Visibilidad estándar en directorio", "Gratuito"],
      ["Perfil Destacado", "Prioridad + insignia Destacado", "$15 – $30"],
      ["Perfil Premium", "Book profesional + redes + castings", "$40 – $80"],
    ],
  },
  {
    letter: "E",
    title: "Paquetes combo",
    subtitle: "Combinaciones diseñadas para campañas integrales.",
    head: ["Paquete", "Incluye", "Tarifa (USD)"],
    rows: [
      ["Lanzamiento de producto", "Publirreportaje + banner 1 mes + 1 IG + 3 stories", "$500 – $900"],
      ["Presencia Trimestral", "3 notas + banner sección + 2 IG/mes + newsletter", "$1,200 – $2,000"],
      ["Alianza Anual", "Cobertura recurrente + Especial Certámenes + campaña IG", "$4,500 – $8,000"],
      ["A la medida", "Combinación personalizada según objetivos", "Cotización"],
    ],
  },
];

const PAGEANTS = [
  { name: "Miss Universe", note: "Cobertura editorial completa" },
  { name: "Miss Grand International", note: "Favoritas, perfiles y análisis" },
  { name: "Miss Earth", note: "Enfoque en propósito y sostenibilidad" },
  { name: "Miss Mundo", note: "Ruta a la corona" },
  { name: "Miss International", note: "Perfiles y cobertura" },
  { name: "Miss Supranational", note: "Análisis editorial" },
];

const TALENT_ROWS = [
  ["Modelos profesionales", "Editorial · Comercial · Pasarela"],
  ["Reinas de belleza", "Nacionales e internacionales"],
  ["Conductoras y presentadoras", "TV · Digital · Eventos"],
  ["Influencers y creadoras", "Moda · Belleza · Lifestyle"],
  ["Personalidades públicas", "Cultura · Entretenimiento · Sociales"],
];

function GoldOrnament({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center justify-center gap-3 ${className}`}>
      <span className="h-px w-16 bg-gradient-to-r from-transparent to-gold/60" />
      <span className="text-gold text-sm">✦</span>
      <span className="h-px w-16 bg-gradient-to-l from-transparent to-gold/60" />
    </div>
  );
}

function Tarifario({ t }: { t: (typeof TARIFAS)[number] }) {
  return (
    <div className="group relative border border-gold/20 bg-gradient-to-b from-white/[0.03] to-transparent backdrop-blur-sm transition-colors hover:border-gold/50">
      {/* Corner marks */}
      <span className="absolute -top-px -left-px h-3 w-3 border-t border-l border-gold" />
      <span className="absolute -top-px -right-px h-3 w-3 border-t border-r border-gold" />
      <span className="absolute -bottom-px -left-px h-3 w-3 border-b border-l border-gold" />
      <span className="absolute -bottom-px -right-px h-3 w-3 border-b border-r border-gold" />

      <div className="flex items-center gap-5 px-6 sm:px-8 py-6 border-b border-gold/20">
        <div className="shrink-0 grid place-items-center h-14 w-14 border border-gold/60 text-gold font-display text-2xl italic">
          {t.letter}
        </div>
        <div className="min-w-0">
          <h3 className="font-display text-2xl sm:text-3xl text-white tracking-tight">{t.title}</h3>
          <p className="mt-1 text-xs sm:text-sm text-white/60">{t.subtitle}</p>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr>
              {t.head.map((h) => (
                <th
                  key={h}
                  className="text-left px-6 sm:px-8 py-4 font-sans text-[10px] tracking-[0.24em] uppercase font-semibold text-gold-bright/80 bg-black/40"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {t.rows.map((r, i) => (
              <tr key={i} className="border-t border-white/5 hover:bg-white/[0.02] transition-colors">
                {r.map((c, j) => (
                  <td
                    key={j}
                    className={`px-6 sm:px-8 py-4 text-white/90 ${
                      j === t.head.length - 1
                        ? "text-gold font-display italic text-base sm:text-lg text-right whitespace-nowrap"
                        : "font-serif-editorial not-italic"
                    }`}
                  >
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function MediaKitPage() {
  const [loading, setLoading] = useState(false);

  async function onDownload() {
    setLoading(true);
    try {
      await generateMediaKitPdf();
    } catch (e) {
      console.error(e);
      alert("No pudimos generar el PDF. Intenta de nuevo.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SiteHeader />

      {/* Botón fijo de descarga */}
      <button
        onClick={onDownload}
        disabled={loading}
        className="fixed bottom-6 right-6 z-50 inline-flex items-center gap-2 px-6 py-4 bg-gold text-ink font-sans text-[11px] tracking-[0.24em] uppercase font-bold shadow-[0_20px_60px_-15px_rgba(199,167,107,0.55)] hover:bg-white transition-colors disabled:opacity-70"
      >
        <Download size={15} />
        {loading ? "Generando…" : "Descargar PDF"}
      </button>

      <main className="flex-1 bg-ink text-white overflow-hidden">
        {/* ============ HERO ============ */}
        <section className="relative border-b border-gold/20">
          {/* Ambient gold glow */}
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[70vh] w-[70vh] rounded-full blur-3xl opacity-[0.18]"
                 style={{ background: "radial-gradient(circle, var(--gold) 0%, transparent 70%)" }} />
            <div className="absolute inset-0 opacity-[0.05]"
                 style={{
                   backgroundImage:
                     "linear-gradient(rgba(199,167,107,.4) 1px, transparent 1px), linear-gradient(90deg, rgba(199,167,107,.4) 1px, transparent 1px)",
                   backgroundSize: "80px 80px",
                 }} />
          </div>

          {/* Corner frame */}
          <div className="absolute inset-6 sm:inset-10 pointer-events-none">
            <span className="absolute top-0 left-0 h-8 w-8 border-t border-l border-gold/50" />
            <span className="absolute top-0 right-0 h-8 w-8 border-t border-r border-gold/50" />
            <span className="absolute bottom-0 left-0 h-8 w-8 border-b border-l border-gold/50" />
            <span className="absolute bottom-0 right-0 h-8 w-8 border-b border-r border-gold/50" />
          </div>

          <div className="relative mx-auto max-w-5xl px-5 sm:px-8 py-28 sm:py-40 text-center">
            <div className="inline-flex items-center gap-3 text-gold text-[10px] tracking-[0.35em] uppercase font-semibold">
              <span className="h-px w-8 bg-gold/60" />
              Edición 2026
              <span className="h-px w-8 bg-gold/60" />
            </div>

            <img
              src={logoAsset.url}
              alt="Glamour & Estilo"
              className="mx-auto mt-10 h-32 sm:h-44 w-auto drop-shadow-[0_10px_40px_rgba(199,167,107,0.25)]"
            />

            <GoldOrnament className="mt-12" />

            <h1 className="mt-10 font-display text-6xl sm:text-8xl lg:text-9xl tracking-[0.08em] text-white leading-none">
              MEDIA
              <span className="block gradient-gold-text italic font-normal tracking-normal mt-2">Kit</span>
            </h1>

            <p className="mt-10 max-w-2xl mx-auto font-serif-editorial italic text-xl sm:text-2xl text-white/70 leading-relaxed">
              La conversación cultural del mundo hispanohablante — moda, belleza, certámenes y lifestyle de lujo.
            </p>

            <p className="mt-10 text-[11px] tracking-[0.32em] uppercase text-gold-bright/80 font-semibold">
              Moda · Belleza · Certámenes · Personalidades · Lifestyle
            </p>

            <button
              onClick={onDownload}
              disabled={loading}
              className="group relative inline-flex items-center gap-3 mt-14 px-12 py-5 bg-gold text-ink hover:bg-white transition-all text-[11px] uppercase tracking-[0.28em] font-bold disabled:opacity-70 shadow-[0_20px_60px_-20px_rgba(199,167,107,0.7)]"
            >
              <Download size={15} />
              {loading ? "Generando PDF…" : "Descargar Media Kit"}
              <ArrowRight size={15} className="transition-transform group-hover:translate-x-1" />
            </button>
          </div>
        </section>

        {/* ============ QUIÉNES SOMOS ============ */}
        <Section eyebrow="Quiénes somos" icon={Sparkles}>
          <div className="grid lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5">
              <p className="font-display text-5xl sm:text-6xl text-white leading-[1.05] tracking-tight">
                Editorial <span className="italic gradient-gold-text">premium</span>, voz cultural.
              </p>
              <GoldOrnament className="mt-8 justify-start" />
            </div>
            <div className="lg:col-span-7">
              <p className="font-serif-editorial text-xl sm:text-2xl leading-relaxed text-white/85">
                Glamour & Estilo es una publicación editorial dedicada a moda, belleza, celebridades y lifestyle de lujo.
                Cubrimos las tendencias, los rostros y los eventos que definen la conversación cultural en Latinoamérica
                y el mundo hispanohablante.
              </p>
              <div className="mt-10 grid gap-x-8 gap-y-6 sm:grid-cols-2">
                {PILLARS.map((p) => (
                  <div key={p.k} className="group relative pl-6">
                    <div className="absolute left-0 top-0 font-display italic text-gold-deep text-sm tracking-widest">
                      {p.n}
                    </div>
                    <div className="ml-6 border-l border-gold/40 pl-5 group-hover:border-gold transition-colors">
                      <div className="font-display text-xl text-gold tracking-wide">{p.k.toUpperCase()}</div>
                      <div className="text-sm text-white/60 mt-1 leading-relaxed">{p.d}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Section>

        {/* ============ CERTÁMENES ============ */}
        <section className="relative border-b border-white/5 bg-gradient-to-b from-black to-ink overflow-hidden">
          <div className="absolute inset-0 pointer-events-none opacity-40"
               style={{
                 backgroundImage:
                   "radial-gradient(ellipse at top right, rgba(199,167,107,.15), transparent 60%), radial-gradient(ellipse at bottom left, rgba(199,167,107,.1), transparent 60%)",
               }} />
          <div className="relative mx-auto max-w-6xl px-5 sm:px-8 py-24 sm:py-32">
            <div className="flex items-center gap-3 text-gold">
              <Crown size={16} />
              <span className="text-[11px] tracking-[0.32em] uppercase font-semibold">Especial editorial</span>
            </div>
            <h2 className="mt-6 font-display text-5xl sm:text-7xl text-white tracking-tight leading-[1.05]">
              Certámenes de <span className="italic gradient-gold-text">belleza</span>
            </h2>
            <div className="divider-gold w-32 my-10" />

            <div className="grid lg:grid-cols-2 gap-12 items-start">
              <p className="font-serif-editorial text-xl sm:text-2xl text-white/85 leading-relaxed">
                Nuestra cobertura especializada en certámenes internacionales es el diferenciador editorial más fuerte
                de Glamour & Estilo. Seguimos la ruta completa: preliminares, gala final, entrevistas, análisis de
                favoritas y perfiles de reinas rumbo a los grandes escenarios.
              </p>

              <div className="grid gap-3">
                {PAGEANTS.map((p, i) => (
                  <div
                    key={p.name}
                    className="flex items-baseline gap-5 border-b border-gold/15 pb-3 group hover:border-gold/60 transition-colors"
                  >
                    <span className="font-display italic text-gold-deep text-sm">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="font-display text-lg text-white group-hover:text-gold transition-colors">
                        {p.name}
                      </div>
                      <div className="text-xs text-white/50 mt-0.5">{p.note}</div>
                    </div>
                    <Star size={12} className="text-gold/60 shrink-0" />
                  </div>
                ))}
              </div>
            </div>

            <p className="mt-16 max-w-3xl font-serif-editorial italic text-lg sm:text-xl text-gold-bright/90 leading-relaxed border-l-2 border-gold pl-6">
              Ideal para marcas de belleza, joyería, moda de gala, turismo internacional y organizaciones oficiales de
              certámenes que buscan audiencia calificada y contexto editorial serio.
            </p>
          </div>
        </section>

        {/* ============ TALENTO ============ */}
        <Section eyebrow="Directorio" title="De talento" icon={Users}>
          <div className="grid lg:grid-cols-2 gap-12 items-start">
            <p className="font-serif-editorial text-xl sm:text-2xl text-white/85 leading-relaxed">
              Una vitrina permanente de casting donde marcas y agencias pueden identificar modelos, reinas de belleza,
              conductoras, influencers y personalidades para campañas, eventos y producciones editoriales.
            </p>
            <div>
              {TALENT_ROWS.map(([a, b]) => (
                <div
                  key={a}
                  className="grid grid-cols-[minmax(0,1fr)_auto] gap-4 py-4 border-b border-gold/15 items-baseline"
                >
                  <span className="font-display text-lg sm:text-xl text-white">{a}</span>
                  <span className="text-xs sm:text-sm text-gold-bright/80 tracking-wider text-right">{b}</span>
                </div>
              ))}
            </div>
          </div>
        </Section>

        {/* ============ AUDIENCIA ============ */}
        <section className="relative border-b border-white/5 bg-black overflow-hidden">
          <div className="absolute inset-0 pointer-events-none opacity-[0.04]"
               style={{
                 backgroundImage:
                   "linear-gradient(rgba(199,167,107,.5) 1px, transparent 1px), linear-gradient(90deg, rgba(199,167,107,.5) 1px, transparent 1px)",
                 backgroundSize: "60px 60px",
               }} />
          <div className="relative mx-auto max-w-6xl px-5 sm:px-8 py-24 sm:py-32">
            <div className="flex items-center gap-3 text-gold">
              <BarChart3 size={16} />
              <span className="text-[11px] tracking-[0.32em] uppercase font-semibold">Audiencia</span>
            </div>
            <h2 className="mt-6 font-display text-5xl sm:text-7xl text-white tracking-tight">
              Alcance <span className="italic gradient-gold-text">& comunidad</span>
            </h2>
            <div className="divider-gold w-32 my-10" />

            <div className="grid gap-6 grid-cols-2 lg:grid-cols-4">
              {[
                { label: "Visitas mensuales", value: "40–50K", small: "sesiones únicas" },
                { label: "Usuarios únicos", value: "25–30K", small: "por mes" },
                { label: "Instagram", value: "+23K", small: "@glamouryestilo.official" },
                { label: "Alcance", value: "LATAM", small: "EE.UU · México · LATAM" },
              ].map((s) => (
                <div
                  key={s.label}
                  className="group relative p-8 border border-gold/25 bg-gradient-to-br from-white/[0.04] to-transparent hover:border-gold/70 hover:from-gold/[0.08] transition-all"
                >
                  <span className="absolute -top-px -left-px h-2.5 w-2.5 border-t border-l border-gold" />
                  <span className="absolute -bottom-px -right-px h-2.5 w-2.5 border-b border-r border-gold" />
                  <div className="text-[10px] tracking-[0.26em] uppercase text-gold-bright font-bold">{s.label}</div>
                  <div className="mt-6 font-display text-4xl sm:text-5xl text-white group-hover:gradient-gold-text transition-all leading-none">
                    {s.value}
                  </div>
                  <div className="mt-4 text-[11px] text-white/50 tracking-wide">{s.small}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ============ TARIFARIO ============ */}
        <Section eyebrow="Tarifario 2026" title="Formatos publicitarios" icon={FileText}>
          <p className="max-w-2xl font-serif-editorial text-lg text-white/70 -mt-4 mb-12">
            Cinco líneas de productos comerciales pensadas para marcas, agencias y campañas — con precios abiertos y
            paquetes a la medida.
          </p>
          <div className="space-y-10">
            {TARIFAS.map((t) => (
              <Tarifario key={t.letter} t={t} />
            ))}
          </div>

          <div className="relative mt-16 overflow-hidden border border-gold/40 p-10 sm:p-16 text-center bg-gradient-to-br from-black via-ink to-black">
            <div className="absolute inset-0 opacity-20 pointer-events-none"
                 style={{ background: "radial-gradient(circle at center, var(--gold) 0%, transparent 60%)" }} />
            <span className="absolute -top-px -left-px h-4 w-4 border-t border-l border-gold" />
            <span className="absolute -top-px -right-px h-4 w-4 border-t border-r border-gold" />
            <span className="absolute -bottom-px -left-px h-4 w-4 border-b border-l border-gold" />
            <span className="absolute -bottom-px -right-px h-4 w-4 border-b border-r border-gold" />

            <div className="relative">
              <div className="text-gold text-[10px] tracking-[0.32em] uppercase font-bold">A la medida</div>
              <GoldOrnament className="my-6" />
              <p className="font-serif-editorial italic text-2xl sm:text-3xl text-white max-w-2xl mx-auto leading-snug">
                ¿Buscas algo distinto? Diseñamos paquetes a la medida para campañas especiales, certámenes, activaciones
                con talento o alianzas anuales.
              </p>
              <a
                href="mailto:contacto@glamouryestilo.com?subject=Cotización%20caso%20especial"
                className="inline-flex items-center gap-2 mt-10 px-10 py-4 bg-gold text-ink hover:bg-white transition-colors text-[11px] uppercase tracking-[0.28em] font-bold"
              >
                <Mail size={14} /> Cotizar caso especial
              </a>
            </div>
          </div>

          <p className="mt-8 text-xs text-white/40 italic text-center">
            Precios sujetos a cambio. IVA no incluido. Tipo de cambio referencial.
          </p>
        </Section>

        {/* ============ CONTACTO ============ */}
        <section className="relative border-t border-gold/20 bg-gradient-to-b from-ink to-black overflow-hidden">
          <div className="absolute inset-0 pointer-events-none opacity-30"
               style={{ background: "radial-gradient(ellipse at center, rgba(199,167,107,.18), transparent 60%)" }} />
          <div className="relative mx-auto max-w-5xl px-5 sm:px-8 py-24 sm:py-32 text-center">
            <div className="inline-flex items-center gap-3 text-gold text-[10px] tracking-[0.32em] uppercase font-bold">
              <span className="h-px w-8 bg-gold/60" /> Contacto <span className="h-px w-8 bg-gold/60" />
            </div>
            <h2 className="mt-8 font-display text-5xl sm:text-7xl text-white tracking-tight">
              Trabajemos <span className="italic gradient-gold-text">juntos</span>
            </h2>
            <GoldOrnament className="mt-10" />

            <div className="mt-14 grid gap-6 sm:grid-cols-2 max-w-3xl mx-auto">
              <ContactItem k="Email" v="contacto@glamouryestilo.com" href="mailto:contacto@glamouryestilo.com" icon={Mail} />
              <ContactItem k="Sitio web" v="glamouryestilo.com" href="https://glamouryestilo.com" icon={Globe} />
              <ContactItem
                k="Instagram"
                v="@glamouryestilo.official"
                href="https://instagram.com/glamouryestilo.official"
                icon={Instagram}
              />
              <ContactItem k="Publicidad" v="glamouryestilo.com/talento" href="/talento" icon={Sparkles} />
            </div>

            <img
              src={logoAsset.url}
              alt="Glamour & Estilo"
              className="mx-auto mt-20 h-16 w-auto opacity-70"
            />
            <div className="mt-6 text-[10px] tracking-[0.32em] uppercase text-gold-deep">
              © 2026 · Glamour & Estilo
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

function Section({
  eyebrow,
  title,
  icon: Icon,
  children,
  alt,
}: {
  eyebrow: string;
  title?: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  children: React.ReactNode;
  alt?: boolean;
}) {
  return (
    <section className={`relative border-b border-white/5 ${alt ? "bg-black/40" : ""}`}>
      <div className="mx-auto max-w-6xl px-5 sm:px-8 py-24 sm:py-32">
        <div className="flex items-center gap-3 text-gold">
          <Icon size={16} className="opacity-80" />
          <span className="text-[11px] tracking-[0.32em] uppercase font-semibold">{eyebrow}</span>
        </div>
        {title ? (
          <>
            <h2 className="mt-6 font-display text-5xl sm:text-7xl text-white tracking-tight leading-[1.05]">
              {title}
            </h2>
            <div className="divider-gold w-32 my-10" />
          </>
        ) : (
          <div className="mt-6" />
        )}
        <div>{children}</div>
      </div>
    </section>
  );
}

function ContactItem({
  k,
  v,
  href,
  icon: Icon,
}: {
  k: string;
  v: string;
  href: string;
  icon?: React.ComponentType<{ size?: number }>;
}) {
  return (
    <a
      href={href}
      className="group relative block border border-gold/25 hover:border-gold/70 bg-gradient-to-br from-white/[0.03] to-transparent hover:from-gold/[0.06] p-6 sm:p-8 text-left transition-all"
    >
      <span className="absolute -top-px -left-px h-2.5 w-2.5 border-t border-l border-gold" />
      <span className="absolute -bottom-px -right-px h-2.5 w-2.5 border-b border-r border-gold" />
      <div className="text-[10px] tracking-[0.26em] uppercase text-gold-bright font-bold flex items-center gap-2">
        {Icon ? <Icon size={12} /> : null}
        {k}
      </div>
      <div className="mt-3 font-display text-xl sm:text-2xl text-white group-hover:text-gold transition-colors break-all">
        {v}
      </div>
    </a>
  );
}
