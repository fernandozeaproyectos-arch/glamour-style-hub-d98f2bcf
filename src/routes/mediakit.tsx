import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  Download, ArrowRight, ArrowUpRight, Sparkles, Crown, Users,
  BarChart3, Mail, Instagram, Globe, Check,
} from "lucide-react";
import Button from "@/components/v2/Button";

import { generateMediaKitPdf } from "@/lib/v2/media-kit-pdf";
import logoAsset from "@/assets/media-kit-logo.png.asset.json";

export const Route = createFileRoute("/mediakit")({
  head: () => ({
    meta: [
      { title: "Media Kit 2026 · Glamour & Estilo" },
      {
        name: "description",
        content:
          "Media Kit editorial de Glamour & Estilo — audiencia, formatos publicitarios, tarifas y paquetes a la medida para marcas de moda, belleza, certámenes y lifestyle de lujo.",
      },
      { property: "og:title", content: "Media Kit 2026 · Glamour & Estilo" },
      { property: "og:description", content: "Publicidad, patrocinios y alianzas editoriales." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://glamouryestilo.com/mediakit" },
      { name: "twitter:card", content: "summary_large_image" },

    ],
    links: [{ rel: "canonical", href: "https://glamouryestilo.com/mediakit" }],
  }),
  component: MediaKitPage,
});

const PILLARS = [
  { k: "Moda", d: "Colecciones, pasarelas y street style de las capitales." },
  { k: "Belleza", d: "Tendencias, skincare y cultura del cuidado." },
  { k: "Certámenes", d: "Miss Universe, Grand, Earth, Mundo." },
  { k: "Glamour", d: "Alfombras rojas y la vida social de la élite." },
  { k: "Turismo", d: "Destinos, hoteles y experiencias de lujo." },
  { k: "Gastronomía", d: "Restaurantes, chefs y cultura culinaria." },
  { k: "Personalidades", d: "Perfiles y entrevistas editoriales." },
  { k: "Talento", d: "Directorio profesional de imagen." },
];

const STATS = [
  { v: "40–50K", k: "Visitas mensuales", s: "sesiones únicas" },
  { v: "25–30K", k: "Usuarios únicos", s: "por mes" },
  { v: "+23K", k: "Comunidad IG", s: "@glamouryestilo.official" },
  { v: "LATAM", k: "Alcance", s: "EE.UU · México · Latam" },
];

const TARIFAS = [
  {
    id: "A", title: "Contenido patrocinado",
    subtitle: "Producción editorial con etiqueta transparente de patrocinio.",
    rows: [
      ["Nota / reseña publicada", "Redacción + publicación", "$155 – $310"],
      ["Publirreportaje", "Editorial + difusión en redes", "$390 – $775"],
      ["Cobertura editorial de evento", "Certamen · Fashion week · Lanzamiento", "$465 – $930"],
      ["Entrevista / perfil", "Producción, edición y publicación", "$390 – $700"],
    ],
  },
  {
    id: "B", title: "Publicidad display",
    subtitle: "Banners visibles en las principales secciones del sitio.",
    rows: [
      ["Banner Home", "Página principal", "$465 – $930 /mes"],
      ["Banner de sección", "Moda, Belleza, Certámenes, etc.", "$235 – $465 /mes"],
      ["Banner en artículo", "Dentro de nota", "$155 – $310 /mes"],
    ],
  },
  {
    id: "C", title: "Instagram + Newsletter",
    subtitle: "Difusión en @glamouryestilo.official y newsletter editorial.",
    rows: [
      ["Post en feed", "Contenido curado", "$125 – $390"],
      ["Reel patrocinado", "Producción + edición", "$185 – $545"],
      ["Paquete de 3 stories", "Con enlace / mención", "$95 – $235"],
      ["Mención en newsletter", "Audiencia editorial", "$155 – $310"],
    ],
  },
  {
    id: "D", title: "Directorio de Talento",
    subtitle: "Planes para el talento profesional del directorio.",
    rows: [
      ["Perfil Básico", "Visibilidad estándar en directorio", "Gratuito"],
      ["Perfil Destacado", "Prioridad + insignia Destacado", "$15 – $30 /mes"],
      ["Perfil Premium", "Book profesional + redes + castings", "$40 – $80 /mes"],
    ],
  },
];

const PACKAGES = [
  {
    name: "Lanzamiento",
    price: "$775 – $1,395",
    tagline: "Ideal para debut de producto o colección.",
    features: [
      "1 Publirreportaje editorial",
      "1 mes de banner de sección",
      "1 post + 3 stories en Instagram",
      "Difusión en newsletter",
    ],
  },
  {
    name: "Presencia Trimestral",
    price: "$1,860 – $3,100",
    tagline: "Para marcas que buscan cadencia editorial.",
    highlight: true,
    features: [
      "3 notas editoriales al trimestre",
      "Banner de sección permanente",
      "2 publicaciones IG por mes",
      "Menciones en newsletter",
    ],
  },
  {
    name: "Alianza Anual",
    price: "$6,975 – $12,400",
    tagline: "Cobertura recurrente + Especiales.",
    features: [
      "Cobertura editorial recurrente",
      "Especial Certámenes patrocinado",
      "Campaña Instagram integral",
      "Reporte de resultados",
    ],
  },
];

const PAGEANTS = [
  "Miss Universe", "Miss Grand International", "Miss Earth",
  "Miss Mundo", "Miss International", "Miss Supranational",
];

const TALENT_ROWS = [
  ["Modelos profesionales", "Editorial · Comercial · Pasarela"],
  ["Reinas de belleza", "Nacionales e internacionales"],
  ["Conductoras y presentadoras", "TV · Digital · Eventos"],
  ["Influencers y creadoras", "Moda · Belleza · Lifestyle"],
  ["Personalidades públicas", "Cultura · Entretenimiento · Sociales"],
];

function MediaKitPage() {
  const [loading, setLoading] = useState(false);

  async function onDownload() {
    setLoading(true);
    try { await generateMediaKitPdf(); }
    catch (e) { console.error(e); alert("No pudimos generar el PDF. Intenta de nuevo."); }
    finally { setLoading(false); }
  }

  return (
    <div className="media-kit min-h-screen flex flex-col bg-kit-paper text-kit-ink">


      {/* Sticky download */}
      <Button
        onClick={onDownload}
        disabled={loading}
        className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 rounded-full bg-kit-ink px-5 py-3 text-xs font-semibold text-kit-paper shadow-kit hover:bg-kit-ink transition-all disabled:opacity-70"
      >
        <Download size={14} />
        {loading ? "Generando…" : "Descargar PDF"}
      </Button>

      <main className="flex-1">
        {/* ============ HERO — Stripe/Apple style ============ */}
        <section className="relative overflow-hidden">
          <div className="mx-auto max-w-7xl px-6 pt-14 pb-16 sm:pt-20 sm:pb-20">
            <div className="inline-flex items-center gap-2 rounded-full border border-kit-ink/10 bg-kit-paper/60 px-4 py-1.5 text-xs font-medium text-kit-text backdrop-blur">
              <span className="h-1.5 w-1.5 rounded-full bg-gold" />
              Media Kit · Edición 2026
            </div>

            <h1 className="mt-8 max-w-5xl serif text-5xl leading-[1.02] tracking-normal text-kit-ink sm:text-7xl lg:text-8xl">
              Editorial<br />
              <span className="italic text-gold-lo">
                para marcas
              </span>{" "}
              con visión.
            </h1>

            <p className="mt-8 max-w-2xl text-lg leading-relaxed text-kit-text sm:text-xl">
              Glamour & Estilo conecta a marcas premium con la audiencia hispanohablante de moda, belleza,
              certámenes y lifestyle de lujo. Cobertura editorial, formatos publicitarios y paquetes a la medida.
            </p>

            <div className="mt-10 flex flex-wrap items-center gap-3">
              <Button
                onClick={onDownload}
                disabled={loading}
                className="group inline-flex items-center gap-2 rounded-full bg-kit-ink px-6 py-3.5 text-sm font-semibold text-kit-paper transition-all hover:bg-kit-ink disabled:opacity-70"
              >
                <Download size={16} />
                {loading ? "Generando PDF…" : "Descargar Media Kit"}
                <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
              </Button>
              <a
                href="mailto:contacto@glamouryestilo.com?subject=Consulta%20Media%20Kit"
                className="inline-flex items-center gap-2 rounded-full border border-kit-ink/15 bg-kit-paper px-6 py-3.5 text-sm font-semibold text-kit-ink transition-all hover:border-kit-ink/40"
              >
                Hablar con el equipo <ArrowUpRight size={16} />
              </a>
            </div>

            {/* Metric strip */}
            <div className="mt-24 grid grid-cols-2 gap-6 border-t border-kit-ink/10 pt-10 sm:grid-cols-4 sm:gap-10">
              {STATS.map((s) => (
                <div key={s.k}>
                  <div className="serif text-4xl tracking-normal text-kit-ink sm:text-5xl">
                    {s.v}
                  </div>
                  <div className="mt-2 text-sm font-medium text-kit-ink">{s.k}</div>
                  <div className="text-xs text-kit-muted">{s.s}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ============ POSITIONING ============ */}
        <section className="border-t border-kit-ink/10 bg-kit-soft">
          <div className="mx-auto max-w-7xl px-6 py-24 sm:py-32">
            <SectionEyebrow icon={Sparkles}>Quiénes somos</SectionEyebrow>
            <div className="mt-6 grid gap-12 lg:grid-cols-12">
              <h2 className="lg:col-span-6 serif text-4xl leading-[1.05] tracking-normal text-kit-ink sm:text-6xl">
                Una voz cultural
                <br />
                <span className="text-kit-muted">para el mundo hispanohablante.</span>
              </h2>
              <div className="lg:col-span-6 lg:pt-2">
                <p className="text-lg leading-relaxed text-kit-text sm:text-xl">
                  Glamour & Estilo es una publicación digital dedicada a moda, belleza, celebridades
                  y lifestyle de lujo. Cubrimos las tendencias, los rostros y los eventos que definen
                  la conversación cultural en Latinoamérica.
                </p>
              </div>
            </div>

            <div className="mt-16 grid gap-px overflow-hidden rounded-lg border border-kit-ink/10 bg-kit-ink/10 sm:grid-cols-2 lg:grid-cols-4">
              {PILLARS.map((p, i) => (
                <div key={p.k} className="group relative bg-kit-paper p-8 transition-colors hover:bg-kit-soft">
                  <div className="text-xs font-medium tabular-nums text-kit-muted">
                    {String(i + 1).padStart(2, "0")}
                  </div>
                  <div className="mt-4 serif text-2xl text-kit-ink">{p.k}</div>
                  <div className="mt-2 text-sm leading-relaxed text-kit-text">{p.d}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ============ CERTÁMENES ============ */}
        <section className="border-t border-kit-ink/10 bg-kit-ink text-kit-paper overflow-hidden">
          <div className="relative mx-auto max-w-7xl px-6 py-24 sm:py-32">

            <div className="relative grid gap-16 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <SectionEyebrow icon={Crown} dark>Especial editorial</SectionEyebrow>
                <h2 className="mt-6 serif text-4xl leading-[1.05] tracking-normal sm:text-6xl">
                  Certámenes de belleza.
                </h2>
                <p className="mt-6 text-lg leading-relaxed text-kit-paper/70">
                  Nuestra cobertura especializada en certámenes internacionales es el diferenciador
                  editorial más fuerte de Glamour & Estilo. Preliminares, gala final, entrevistas y
                  análisis de favoritas.
                </p>
                <p className="mt-6 rounded-lg border border-kit-paper/15 bg-kit-paper/5 p-6 text-sm leading-relaxed text-kit-paper/80">
                  Ideal para marcas de belleza, joyería, moda de gala, turismo internacional y
                  organizaciones oficiales que buscan audiencia calificada.
                </p>
              </div>

              <div className="lg:col-span-7">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {PAGEANTS.map((p, i) => (
                    <div
                      key={p}
                      className="group flex items-center gap-4 rounded-lg border border-kit-paper/10 bg-kit-paper/5 p-5 backdrop-blur transition-colors hover:border-kit-paper/30 hover:bg-kit-paper/10"
                    >
                      <span className="serif italic text-kit-paper/40 text-sm tabular-nums">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span className="serif text-xl">{p}</span>
                      <ArrowUpRight size={16} className="ml-auto text-kit-paper/40 group-hover:text-kit-paper transition-colors" />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ============ TALENTO ============ */}
        <section className="border-t border-kit-ink/10 bg-kit-paper">
          <div className="mx-auto max-w-7xl px-6 py-24 sm:py-32">
            <div className="grid gap-16 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <SectionEyebrow icon={Users}>Directorio</SectionEyebrow>
                <h2 className="mt-6 serif text-4xl leading-[1.05] tracking-normal text-kit-ink sm:text-6xl">
                  Talento.
                </h2>
                <p className="mt-6 text-lg leading-relaxed text-kit-text">
                  Red curada de modelos, reinas de belleza, conductoras, influencers y personalidades
                  que se suman a Glamour & Estilo para acceder a vinculación con marcas, campañas y
                  producciones editoriales.
                </p>
              </div>

              <div className="lg:col-span-7">
                <div className="divide-y divide-kit-ink/10 rounded-lg border border-kit-ink/10">
                  {TALENT_ROWS.map(([a, b]) => (
                    <div key={a} className="grid grid-cols-1 sm:grid-cols-2 items-baseline gap-4 p-6 sm:p-7">
                      <span className="serif text-xl text-kit-ink sm:text-2xl">{a}</span>
                      <span className="text-xs text-kit-muted sm:text-sm">{b}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ============ AUDIENCIA — Stripe metric cards ============ */}
        <section className="border-t border-kit-ink/10 bg-kit-soft">
          <div className="mx-auto max-w-7xl px-6 py-24 sm:py-32">
            <div className="max-w-3xl">
              <SectionEyebrow icon={BarChart3}>Audiencia</SectionEyebrow>
              <h2 className="mt-6 serif text-4xl leading-[1.05] tracking-normal text-kit-ink sm:text-6xl">
                Alcance y comunidad.
              </h2>
              <p className="mt-6 text-lg leading-relaxed text-kit-text">
                Audiencia editorial cualificada, activa en canales propios y redes sociales, con
                fuerte presencia en Estados Unidos, México y el resto de Latinoamérica.
              </p>
            </div>

            <div className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {STATS.map((s, i) => (
                <div
                  key={s.k}
                  className="group relative overflow-hidden rounded-lg border border-kit-ink/10 bg-kit-paper p-8 transition-all hover:-translate-y-0.5 hover:shadow-kit"
                >

                  <div className="text-xs font-semibold uppercase tracking-wider text-kit-muted">{s.k}</div>
                  <div className="mt-6 serif text-5xl tracking-normal text-kit-ink">{s.v}</div>
                  <div className="mt-3 text-sm text-kit-muted">{s.s}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ============ TARIFARIO ============ */}
        <section className="border-t border-kit-ink/10 bg-kit-paper">
          <div className="mx-auto max-w-7xl px-6 py-24 sm:py-32">
            <div className="max-w-3xl">
              <SectionEyebrow>Tarifario 2026</SectionEyebrow>
              <h2 className="mt-6 serif text-4xl leading-[1.05] tracking-normal text-kit-ink sm:text-6xl">
                Formatos publicitarios.
              </h2>
              <p className="mt-6 text-lg leading-relaxed text-kit-text">
                Cuatro líneas de productos comerciales con precios abiertos, más paquetes combinados
                para campañas integrales.
              </p>
            </div>

            <div className="mt-16 space-y-6">
              {TARIFAS.map((t) => (
                <div key={t.id} className="overflow-hidden rounded-lg border border-kit-ink/10 bg-kit-paper">
                  <div className="flex flex-wrap items-center gap-4 border-b border-kit-ink/10 bg-kit-soft px-6 py-5 sm:px-8">
                    <span className="grid h-10 w-10 place-items-center rounded-full bg-kit-ink serif text-lg text-kit-paper">
                      {t.id}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="serif text-xl text-kit-ink sm:text-2xl">{t.title}</h3>
                      <p className="text-sm text-kit-muted">{t.subtitle}</p>
                    </div>
                  </div>
                  <div className="divide-y divide-kit-ink/10">
                    {t.rows.map(([a, b, c], i) => (
                      <div key={i} className="grid grid-cols-1 gap-2 px-6 py-5 sm:grid-cols-[1.2fr_1.5fr_auto] sm:items-center sm:gap-8 sm:px-8">
                        <div className="font-medium text-kit-ink">{a}</div>
                        <div className="text-sm text-kit-text">{b}</div>
                        <div className="serif text-lg text-kit-ink sm:text-right">{c}</div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Packages */}
            <div className="mt-24">
              <div className="max-w-3xl">
                <SectionEyebrow>Paquetes combinados</SectionEyebrow>
                <h3 className="mt-6 serif text-3xl tracking-normal text-kit-ink sm:text-5xl">
                  Diseñados para campañas integrales.
                </h3>
              </div>

              <div className="mt-12 grid gap-6 lg:grid-cols-3">
                {PACKAGES.map((p) => (
                  <div
                    key={p.name}
                    className={`relative rounded-lg border p-8 transition-all ${
                      p.highlight
                        ? "border-transparent bg-kit-ink text-kit-paper shadow-kit"
                        : "border-kit-ink/10 bg-kit-paper hover:border-kit-ink/25"
                    }`}
                  >
                    {p.highlight && (
                      <span className="absolute -top-3 left-8 rounded-full bg-gold px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-kit-paper">
                        Más elegido
                      </span>
                    )}
                    <div className={`text-xs font-semibold uppercase tracking-wider ${p.highlight ? "text-kit-paper/60" : "text-kit-muted"}`}>
                      {p.name}
                    </div>
                    <div className="mt-6 serif text-4xl tracking-normal">{p.price}</div>
                    <div className={`mt-2 text-sm ${p.highlight ? "text-kit-paper/70" : "text-kit-text"}`}>{p.tagline}</div>
                    <div className={`my-6 h-px ${p.highlight ? "bg-kit-paper/15" : "bg-kit-ink/10"}`} />
                    <ul className="space-y-3">
                      {p.features.map((f) => (
                        <li key={f} className="flex items-start gap-3 text-sm">
                          <Check size={16} className={p.highlight ? "mt-0.5 shrink-0 text-gold-hi" : "mt-0.5 shrink-0 text-gold-lo"} />
                          <span className={p.highlight ? "text-kit-paper/90" : "text-kit-text"}>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              {/* CTA custom */}
              <div className="mt-10 flex flex-wrap items-center justify-between gap-6 rounded-lg border border-kit-ink/10 bg-kit-soft p-8 sm:p-10">
                <div className="max-w-xl">
                  <div className="text-xs font-semibold uppercase tracking-wider text-kit-muted">A la medida</div>
                  <div className="mt-2 serif text-2xl tracking-normal text-kit-ink sm:text-3xl">
                    ¿Buscas algo distinto? Diseñamos paquetes para campañas especiales.
                  </div>
                </div>
                <a
                  href="mailto:contacto@glamouryestilo.com?subject=Cotización%20caso%20especial"
                  className="inline-flex items-center gap-2 rounded-full bg-kit-ink px-6 py-3.5 text-sm font-semibold text-kit-paper! hover:text-kit-paper! focus:text-kit-paper! transition-all hover:bg-kit-ink"
                >
                  <Mail size={16} /> Cotizar
                </a>
              </div>

              <p className="mt-6 text-center text-xs text-kit-muted">
                Precios sujetos a cambio. IVA no incluido. Tipo de cambio referencial.
              </p>
              <p className="mt-2 text-center text-[11px] uppercase tracking-wider text-kit-muted">
                Tarifas actualizadas — vigentes desde 2026.
              </p>
            </div>
          </div>
        </section>

        {/* ============ CONTACTO ============ */}
        <section className="relative overflow-hidden border-t border-kit-ink/10 bg-kit-ink text-kit-paper">
          <div className="relative mx-auto max-w-7xl px-6 py-24 sm:py-32">
            <div className="max-w-3xl">
              <SectionEyebrow dark>Contacto</SectionEyebrow>
              <h2 className="mt-6 serif text-5xl leading-[1.02] tracking-normal sm:text-7xl">
                Trabajemos<br />
                <span className="italic text-gold-hi">
                  juntos.
                </span>
              </h2>
              <p className="mt-6 text-lg leading-relaxed text-kit-paper/70">
                Cuéntanos qué necesitas. Enviamos propuestas a la medida en menos de 48 horas.
              </p>
            </div>

            <div className="mt-14 grid gap-4 sm:grid-cols-3">
              <ContactCard k="Email" v="contacto@glamouryestilo.com" href="mailto:contacto@glamouryestilo.com" icon={Mail} />
              <ContactCard k="Sitio web" v="glamouryestilo.com" href="https://glamouryestilo.com" icon={Globe} />
              <ContactCard k="Instagram" v="@glamouryestilo.official" href="https://instagram.com/glamouryestilo.official" icon={Instagram} />
            </div>

            <div className="mt-20 flex items-center gap-4 border-t border-kit-paper/10 pt-10">
              <img src={logoAsset.url} alt="Glamour & Estilo" className="h-10 w-auto opacity-90" />
              <div className="text-xs uppercase tracking-widest text-kit-paper/50">© 2026 Glamour & Estilo</div>
            </div>
          </div>
        </section>
      </main>


    </div>
  );
}

function SectionEyebrow({
  children, icon: Icon, dark,
}: { children: React.ReactNode; icon?: React.ComponentType<{ size?: number; className?: string }>; dark?: boolean }) {
  return (
    <div className={`inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] ${dark ? "text-kit-paper/70" : "text-kit-muted"}`}>
      {Icon && <Icon size={14} className="opacity-80" />}
      {children}
    </div>
  );
}

function ContactCard({
  k, v, href, icon: Icon,
}: { k: string; v: string; href: string; icon: React.ComponentType<{ size?: number }> }) {
  return (
    <a
      href={href}
      className="group flex flex-col justify-between gap-6 rounded-lg border border-kit-paper/15 bg-kit-paper/5 p-6 backdrop-blur transition-all hover:-translate-y-0.5 hover:border-kit-paper/30 hover:bg-kit-paper/10"
    >
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-kit-paper/60">
        <Icon size={14} /> {k}
      </div>
      <div className="flex items-end justify-between gap-3">
        <span className="serif text-lg break-all sm:text-xl">{v}</span>
        <ArrowUpRight size={18} className="shrink-0 text-kit-paper/50 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1 group-hover:text-kit-paper" />
      </div>
    </a>
  );
}
