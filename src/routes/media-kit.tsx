import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Download, Sparkles, Crown, Users, BarChart3, Mail, Instagram, FileText } from "lucide-react";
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
  { k: "Moda", d: "Colecciones, pasarelas y street style." },
  { k: "Belleza", d: "Tendencias, skincare y cultura del cuidado." },
  { k: "Certámenes", d: "Miss Universe, Grand, Earth, Mundo." },
  { k: "Glamour", d: "Alfombras rojas y vida social." },
  { k: "Turismo", d: "Destinos y experiencias de lujo." },
  { k: "Personalidades", d: "Perfiles y entrevistas editoriales." },
  { k: "Talento", d: "Directorio profesional de imagen." },
];

const TARIFAS_A = {
  title: "A · Contenido patrocinado",
  head: ["Producto", "Incluye", "Tarifa (USD)"],
  rows: [
    ["Nota / reseña publicada", "Redacción + publicación", "$100 – $200"],
    ["Publirreportaje", "Editorial + etiqueta + difusión en redes", "$250 – $500"],
    ["Cobertura editorial de evento", "Certamen, fashion week, lanzamiento", "$300 – $600"],
    ["Entrevista / perfil", "Producción, edición y publicación", "$250 – $450"],
  ],
};
const TARIFAS_B = {
  title: "B · Publicidad display",
  head: ["Formato", "Ubicación", "Tarifa (USD)"],
  rows: [
    ["Banner Home", "Página principal", "$300 – $600 /mes"],
    ["Banner de sección", "Moda, Belleza, Certámenes, etc.", "$150 – $300 /mes"],
    ["Banner en artículo", "Dentro de nota", "$100 – $200 /mes"],
  ],
};
const TARIFAS_C = {
  title: "C · Instagram",
  head: ["Producto", "Tarifa (USD)"],
  rows: [
    ["Post en feed", "$80 – $250"],
    ["Reel patrocinado", "$120 – $350"],
    ["Paquete de 3 stories", "$60 – $150"],
    ["Mención en newsletter", "$100 – $200"],
  ],
};
const TARIFAS_D = {
  title: "D · Directorio de Talento",
  head: ["Plan", "Incluye", "Tarifa (USD/mes)"],
  rows: [
    ["Perfil Básico", "Visibilidad estándar en directorio", "Gratuito"],
    ["Perfil Destacado", "Prioridad + insignia Destacado", "$15 – $30"],
    ["Perfil Premium", "Book profesional + redes + castings", "$40 – $80"],
  ],
};
const TARIFAS_E = {
  title: "E · Paquetes combo",
  head: ["Paquete", "Incluye", "Tarifa (USD)"],
  rows: [
    ["Lanzamiento de producto", "Publirreportaje + banner 1 mes + 1 IG + 3 stories", "$500 – $900"],
    ["Presencia Trimestral", "3 notas + banner sección + 2 IG/mes + newsletter", "$1,200 – $2,000"],
    ["Alianza Anual", "Cobertura recurrente + Especial Certámenes + campaña IG", "$4,500 – $8,000"],
    ["A la medida", "Combinación personalizada según objetivos", "Cotización"],
  ],
};

function Tarifario({ t }: { t: { title: string; head: string[]; rows: string[][] } }) {
  return (
    <div className="border border-gold/30">
      <div className="px-5 py-3 bg-gold/10 border-b border-gold/30">
        <h3 className="font-display text-xl text-gold tracking-wide">{t.title}</h3>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-ink/60 text-gold">
              {t.head.map((h) => (
                <th key={h} className="text-left px-5 py-3 font-sans text-[11px] tracking-[0.18em] uppercase font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {t.rows.map((r, i) => (
              <tr key={i} className="border-t border-white/10">
                {r.map((c, j) => (
                  <td
                    key={j}
                    className={`px-5 py-3.5 text-white/90 ${
                      j === t.head.length - 1 ? "text-gold font-semibold text-right whitespace-nowrap" : ""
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
        className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-6 py-4 bg-gold text-ink font-sans text-xs tracking-[0.22em] uppercase font-semibold shadow-luxe hover:bg-white transition-colors disabled:opacity-70"
      >
        <Download size={16} />
        {loading ? "Generando…" : "Descargar PDF"}
      </button>

      <main className="flex-1 bg-ink text-white">
        {/* HERO */}
        <section className="relative overflow-hidden border-b border-gold/20">
          <div className="mx-auto max-w-4xl px-5 sm:px-8 py-24 sm:py-32 text-center">
            <img src={logoAsset.url} alt="Glamour & Estilo" className="mx-auto h-28 sm:h-36 w-auto" />
            <div className="divider-gold w-40 mx-auto my-10" />
            <h1 className="font-display text-5xl sm:text-7xl tracking-[0.15em] text-white">MEDIA KIT</h1>
            <p className="mt-4 font-serif-editorial text-3xl text-gold">2026</p>
            <p className="mt-8 text-[11px] tracking-[0.28em] uppercase text-white/70">
              Moda · Belleza · Certámenes · Personalidades · Lifestyle
            </p>
            <button
              onClick={onDownload}
              disabled={loading}
              className="inline-flex items-center gap-2 mt-12 px-10 py-4 bg-gold text-ink hover:bg-white transition-colors text-xs uppercase tracking-[0.22em] font-semibold disabled:opacity-70"
            >
              <Download size={14} />
              {loading ? "Generando PDF…" : "Descargar Media Kit"}
            </button>
          </div>
        </section>

        {/* QUIÉNES SOMOS */}
        <Section eyebrow="Quiénes somos" title="Revista digital premium" icon={Sparkles}>
          <p className="font-serif-editorial text-xl leading-relaxed text-white/85 max-w-3xl">
            Glamour & Estilo es una publicación editorial en español dedicada a moda, belleza, celebridades y lifestyle de
            lujo. Cubrimos las tendencias, los rostros y los eventos que definen la conversación cultural en Latinoamérica
            y el mundo hispanohablante.
          </p>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {PILLARS.map((p) => (
              <div key={p.k} className="border-l-2 border-gold/60 pl-4">
                <div className="font-display text-lg text-gold tracking-wider">{p.k.toUpperCase()}</div>
                <div className="text-sm text-white/70 mt-1">{p.d}</div>
              </div>
            ))}
          </div>
        </Section>

        {/* CERTÁMENES */}
        <Section eyebrow="Especial" title="Certámenes de belleza" icon={Crown} alt>
          <p className="font-serif-editorial text-xl text-white/85 max-w-3xl leading-relaxed">
            Nuestra cobertura especializada en certámenes internacionales es el diferenciador editorial más fuerte de la
            revista. Miss Universe, Miss Grand International, Miss Earth, Miss Mundo, Miss International y Miss
            Supranational — con perfiles, favoritas y análisis.
          </p>
          <p className="mt-8 text-gold font-serif-editorial text-lg max-w-3xl">
            Ideal para marcas de belleza, joyería, moda de gala, turismo internacional y organizaciones oficiales que
            buscan audiencia calificada y contexto editorial serio.
          </p>
        </Section>

        {/* TALENTO */}
        <Section eyebrow="Directorio" title="De talento" icon={Users}>
          <p className="font-serif-editorial text-xl text-white/85 max-w-3xl leading-relaxed">
            Una vitrina permanente de casting donde marcas y agencias pueden identificar modelos, reinas de belleza,
            conductoras, influencers y personalidades para campañas, eventos y producciones editoriales.
          </p>
        </Section>

        {/* AUDIENCIA */}
        <Section eyebrow="Audiencia" title="Alcance y comunidad" icon={BarChart3} alt>
          <p className="text-xs text-white/40 uppercase tracking-[0.2em] mb-8">
            Datos por actualizar con Analytics y Meta Business
          </p>
          <div className="grid gap-5 grid-cols-2 lg:grid-cols-3">
            {[
              "Visitas mensuales",
              "Usuarios únicos",
              "Seguidores Instagram",
              "Tasa de engagement",
              "Suscriptores newsletter",
              "Países principales",
            ].map((k) => (
              <div key={k} className="border border-gold/30 p-6">
                <div className="text-[10px] tracking-[0.22em] uppercase text-gold font-semibold">{k}</div>
                <div className="mt-3 font-display text-4xl text-white/40">—</div>
              </div>
            ))}
          </div>
        </Section>

        {/* TARIFARIO */}
        <Section eyebrow="Tarifario" title="Formatos publicitarios" icon={FileText}>
          <div className="space-y-8">
            <Tarifario t={TARIFAS_A} />
            <Tarifario t={TARIFAS_B} />
            <Tarifario t={TARIFAS_C} />
            <Tarifario t={TARIFAS_D} />
            <Tarifario t={TARIFAS_E} />
          </div>

          <div className="mt-12 border border-gold/40 p-8 sm:p-12 text-center bg-black/40">
            <p className="font-serif-editorial italic text-2xl text-gold max-w-2xl mx-auto leading-snug">
              ¿Buscas algo distinto? Diseñamos paquetes a la medida para campañas especiales, certámenes, activaciones con
              talento o alianzas anuales.
            </p>
            <a
              href="mailto:contacto@glamouryestilo.com?subject=Cotización%20caso%20especial"
              className="inline-flex items-center gap-2 mt-8 px-8 py-3.5 bg-gold text-ink hover:bg-white transition-colors text-xs uppercase tracking-[0.22em] font-semibold"
            >
              <Mail size={14} /> Cotizar caso especial
            </a>
          </div>

          <p className="mt-6 text-xs text-white/50 italic text-center">
            Precios sujetos a cambio. IVA no incluido. Tipo de cambio referencial.
          </p>
        </Section>

        {/* CASOS */}
        <Section eyebrow="Alianzas" title="Casos de éxito" icon={Sparkles} alt>
          <p className="text-gold font-serif-editorial text-lg">Marcas que han confiado en Glamour & Estilo —</p>
          <p className="mt-3 text-white/40 text-sm italic">
            Sección editable — se completa conforme se cierren campañas y alianzas comerciales.
          </p>
        </Section>

        {/* CONTACTO */}
        <Section eyebrow="Contacto" title="Trabajemos juntos" icon={Mail}>
          <div className="grid gap-8 sm:grid-cols-2 max-w-3xl">
            <ContactItem k="Email" v="contacto@glamouryestilo.com" href="mailto:contacto@glamouryestilo.com" />
            <ContactItem k="Sitio web" v="glamouryestilo.com" href="https://glamouryestilo.com" />
            <ContactItem k="Instagram" v="@glamouryestilo" href="https://instagram.com/glamouryestilo" icon={Instagram} />
            <ContactItem k="Publicidad" v="glamouryestilo.com/talento" href="/talento" />
          </div>
        </Section>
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
  title: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  children: React.ReactNode;
  alt?: boolean;
}) {
  return (
    <section className={`border-b border-white/5 ${alt ? "bg-black/40" : ""}`}>
      <div className="mx-auto max-w-6xl px-5 sm:px-8 py-20 sm:py-28">
        <div className="flex items-center gap-3 text-gold">
          <Icon size={16} className="opacity-80" />
          <span className="text-[11px] tracking-[0.28em] uppercase font-semibold">{eyebrow}</span>
        </div>
        <h2 className="mt-4 font-display text-4xl sm:text-6xl text-white tracking-tight">{title}</h2>
        <div className="divider-gold w-24 my-8" />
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
    <a href={href} className="block group border-b border-gold/30 pb-4">
      <div className="text-[10px] tracking-[0.24em] uppercase text-gold font-semibold flex items-center gap-2">
        {Icon ? <Icon size={12} /> : null}
        {k}
      </div>
      <div className="mt-2 font-display text-2xl text-white group-hover:text-gold transition-colors">{v}</div>
    </a>
  );
}
