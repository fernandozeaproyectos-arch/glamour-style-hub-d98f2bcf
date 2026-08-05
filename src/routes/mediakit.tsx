import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  Download, ArrowRight, ArrowUpRight, Sparkles, Crown, Users,
  BarChart3, Mail, Instagram, Globe, Check,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { generateMediaKitPdf } from "@/lib/media-kit-pdf";
import logoAsset from "@/assets/logo-glamour-estilo.png.asset.json";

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
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:image", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/b3Z8moyjIvOo6jtHPVmhPjrJ5sm1/social-images/social-1779997664077-WhatsApp_Image_2026-05-27_at_12.48.08_AM.webp" },
      { property: "og:image:secure_url", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/b3Z8moyjIvOo6jtHPVmhPjrJ5sm1/social-images/social-1779997664077-WhatsApp_Image_2026-05-27_at_12.48.08_AM.webp" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: "Glamour & Estilo" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://storage.googleapis.com/gpt-engineer-file-uploads/b3Z8moyjIvOo6jtHPVmhPjrJ5sm1/social-images/social-1779997664077-WhatsApp_Image_2026-05-27_at_12.48.08_AM.webp" },
    ],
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
    <div className="min-h-screen flex flex-col bg-white text-neutral-900">
      <SiteHeader />

      {/* Sticky download */}
      <button
        onClick={onDownload}
        disabled={loading}
        className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 rounded-full bg-neutral-900 px-5 py-3 text-xs font-semibold text-white shadow-[0_10px_40px_-10px_rgba(0,0,0,0.4)] hover:bg-neutral-800 transition-all disabled:opacity-70"
      >
        <Download size={14} />
        {loading ? "Generando…" : "Descargar PDF"}
      </button>

      <main className="flex-1">
        {/* ============ HERO — Stripe/Apple style ============ */}
        <section className="relative overflow-hidden">
          {/* Colorful ambient gradient — Stripe signature */}
          <div className="pointer-events-none absolute inset-0 -z-10">
            <div className="absolute -top-40 -left-40 h-[600px] w-[600px] rounded-full opacity-40 blur-3xl"
              style={{ background: "radial-gradient(circle, #a78bfa 0%, transparent 70%)" }} />
            <div className="absolute top-20 right-0 h-[500px] w-[500px] rounded-full opacity-40 blur-3xl"
              style={{ background: "radial-gradient(circle, #38bdf8 0%, transparent 70%)" }} />
            <div className="absolute bottom-0 left-1/3 h-[500px] w-[500px] rounded-full opacity-35 blur-3xl"
              style={{ background: "radial-gradient(circle, #fb7185 0%, transparent 70%)" }} />
          </div>

          <div className="mx-auto max-w-7xl px-6 pt-24 pb-32 sm:pt-32 sm:pb-40 lg:pt-40">
            <div className="inline-flex items-center gap-2 rounded-full border border-neutral-900/10 bg-white/60 px-4 py-1.5 text-xs font-medium text-neutral-700 backdrop-blur">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Media Kit · Edición 2026
            </div>

            <h1 className="mt-8 max-w-5xl font-display text-5xl leading-[1.02] tracking-tight text-neutral-950 sm:text-7xl lg:text-[8.5rem]">
              Editorial<br />
              <span className="italic bg-gradient-to-r from-indigo-600 via-fuchsia-500 to-rose-500 bg-clip-text text-transparent">
                para marcas
              </span>{" "}
              con visión.
            </h1>

            <p className="mt-8 max-w-2xl text-lg leading-relaxed text-neutral-700 sm:text-xl">
              Glamour & Estilo conecta a marcas premium con la audiencia hispanohablante de moda, belleza,
              certámenes y lifestyle de lujo. Cobertura editorial, formatos publicitarios y paquetes a la medida.
            </p>

            <div className="mt-10 flex flex-wrap items-center gap-3">
              <button
                onClick={onDownload}
                disabled={loading}
                className="group inline-flex items-center gap-2 rounded-full bg-neutral-900 px-6 py-3.5 text-sm font-semibold text-white transition-all hover:bg-neutral-800 disabled:opacity-70"
              >
                <Download size={16} />
                {loading ? "Generando PDF…" : "Descargar Media Kit"}
                <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
              </button>
              <a
                href="mailto:contacto@glamouryestilo.com?subject=Consulta%20Media%20Kit"
                className="inline-flex items-center gap-2 rounded-full border border-neutral-900/15 bg-white px-6 py-3.5 text-sm font-semibold text-neutral-900 transition-all hover:border-neutral-900/40"
              >
                Hablar con el equipo <ArrowUpRight size={16} />
              </a>
            </div>

            {/* Metric strip */}
            <div className="mt-24 grid grid-cols-2 gap-6 border-t border-neutral-900/10 pt-10 sm:grid-cols-4 sm:gap-10">
              {STATS.map((s) => (
                <div key={s.k}>
                  <div className="font-display text-4xl tracking-tight text-neutral-950 sm:text-5xl">
                    {s.v}
                  </div>
                  <div className="mt-2 text-sm font-medium text-neutral-900">{s.k}</div>
                  <div className="text-xs text-neutral-500">{s.s}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ============ POSITIONING ============ */}
        <section className="border-t border-neutral-900/10 bg-neutral-50">
          <div className="mx-auto max-w-7xl px-6 py-24 sm:py-32">
            <SectionEyebrow icon={Sparkles}>Quiénes somos</SectionEyebrow>
            <div className="mt-6 grid gap-12 lg:grid-cols-12">
              <h2 className="lg:col-span-6 font-display text-4xl leading-[1.05] tracking-tight text-neutral-950 sm:text-6xl">
                Una voz cultural
                <br />
                <span className="text-neutral-500">para el mundo hispanohablante.</span>
              </h2>
              <div className="lg:col-span-6 lg:pt-2">
                <p className="text-lg leading-relaxed text-neutral-700 sm:text-xl">
                  Glamour & Estilo es una publicación digital dedicada a moda, belleza, celebridades
                  y lifestyle de lujo. Cubrimos las tendencias, los rostros y los eventos que definen
                  la conversación cultural en Latinoamérica.
                </p>
              </div>
            </div>

            <div className="mt-16 grid gap-px overflow-hidden rounded-2xl border border-neutral-900/10 bg-neutral-900/10 sm:grid-cols-2 lg:grid-cols-4">
              {PILLARS.map((p, i) => (
                <div key={p.k} className="group relative bg-white p-8 transition-colors hover:bg-neutral-50">
                  <div className="text-xs font-medium tabular-nums text-neutral-400">
                    {String(i + 1).padStart(2, "0")}
                  </div>
                  <div className="mt-4 font-display text-2xl text-neutral-950">{p.k}</div>
                  <div className="mt-2 text-sm leading-relaxed text-neutral-600">{p.d}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ============ CERTÁMENES ============ */}
        <section className="border-t border-neutral-900/10 bg-neutral-950 text-white overflow-hidden">
          <div className="relative mx-auto max-w-7xl px-6 py-24 sm:py-32">
            <div className="pointer-events-none absolute -right-20 top-0 h-96 w-96 rounded-full opacity-30 blur-3xl"
              style={{ background: "radial-gradient(circle, #f472b6 0%, transparent 70%)" }} />
            <div className="pointer-events-none absolute -left-20 bottom-0 h-96 w-96 rounded-full opacity-30 blur-3xl"
              style={{ background: "radial-gradient(circle, #818cf8 0%, transparent 70%)" }} />

            <div className="relative grid gap-16 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <SectionEyebrow icon={Crown} dark>Especial editorial</SectionEyebrow>
                <h2 className="mt-6 font-display text-4xl leading-[1.05] tracking-tight sm:text-6xl">
                  Certámenes de belleza.
                </h2>
                <p className="mt-6 text-lg leading-relaxed text-white/70">
                  Nuestra cobertura especializada en certámenes internacionales es el diferenciador
                  editorial más fuerte de Glamour & Estilo. Preliminares, gala final, entrevistas y
                  análisis de favoritas.
                </p>
                <p className="mt-6 rounded-2xl border border-white/15 bg-white/5 p-6 text-sm leading-relaxed text-white/80">
                  Ideal para marcas de belleza, joyería, moda de gala, turismo internacional y
                  organizaciones oficiales que buscan audiencia calificada.
                </p>
              </div>

              <div className="lg:col-span-7">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {PAGEANTS.map((p, i) => (
                    <div
                      key={p}
                      className="group flex items-center gap-4 rounded-xl border border-white/10 bg-white/5 p-5 backdrop-blur transition-colors hover:border-white/30 hover:bg-white/10"
                    >
                      <span className="font-display italic text-white/40 text-sm tabular-nums">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span className="font-display text-xl">{p}</span>
                      <ArrowUpRight size={16} className="ml-auto text-white/40 group-hover:text-white transition-colors" />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ============ TALENTO ============ */}
        <section className="border-t border-neutral-900/10 bg-white">
          <div className="mx-auto max-w-7xl px-6 py-24 sm:py-32">
            <div className="grid gap-16 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <SectionEyebrow icon={Users}>Directorio</SectionEyebrow>
                <h2 className="mt-6 font-display text-4xl leading-[1.05] tracking-tight text-neutral-950 sm:text-6xl">
                  Talento.
                </h2>
                <p className="mt-6 text-lg leading-relaxed text-neutral-700">
                  Red curada de modelos, reinas de belleza, conductoras, influencers y personalidades
                  que se suman a Glamour & Estilo para acceder a vinculación con marcas, campañas y
                  producciones editoriales.
                </p>
              </div>

              <div className="lg:col-span-7">
                <div className="divide-y divide-neutral-900/10 rounded-2xl border border-neutral-900/10">
                  {TALENT_ROWS.map(([a, b]) => (
                    <div key={a} className="grid grid-cols-[1fr_auto] items-baseline gap-4 p-6 sm:p-7">
                      <span className="font-display text-xl text-neutral-950 sm:text-2xl">{a}</span>
                      <span className="text-xs text-neutral-500 sm:text-sm">{b}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ============ AUDIENCIA — Stripe metric cards ============ */}
        <section className="border-t border-neutral-900/10 bg-gradient-to-b from-neutral-50 to-white">
          <div className="mx-auto max-w-7xl px-6 py-24 sm:py-32">
            <div className="max-w-3xl">
              <SectionEyebrow icon={BarChart3}>Audiencia</SectionEyebrow>
              <h2 className="mt-6 font-display text-4xl leading-[1.05] tracking-tight text-neutral-950 sm:text-6xl">
                Alcance y comunidad.
              </h2>
              <p className="mt-6 text-lg leading-relaxed text-neutral-700">
                Audiencia editorial cualificada, activa en canales propios y redes sociales, con
                fuerte presencia en Estados Unidos, México y el resto de Latinoamérica.
              </p>
            </div>

            <div className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {STATS.map((s, i) => (
                <div
                  key={s.k}
                  className="group relative overflow-hidden rounded-2xl border border-neutral-900/10 bg-white p-8 transition-all hover:-translate-y-0.5 hover:shadow-[0_20px_60px_-25px_rgba(0,0,0,0.25)]"
                >
                  <div className="absolute inset-x-0 top-0 h-1 opacity-70"
                    style={{
                      background: [
                        "linear-gradient(90deg,#818cf8,#a78bfa)",
                        "linear-gradient(90deg,#38bdf8,#818cf8)",
                        "linear-gradient(90deg,#f472b6,#fb7185)",
                        "linear-gradient(90deg,#fbbf24,#f472b6)",
                      ][i % 4],
                    }}
                  />
                  <div className="text-xs font-semibold uppercase tracking-wider text-neutral-500">{s.k}</div>
                  <div className="mt-6 font-display text-5xl tracking-tight text-neutral-950">{s.v}</div>
                  <div className="mt-3 text-sm text-neutral-500">{s.s}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ============ TARIFARIO ============ */}
        <section className="border-t border-neutral-900/10 bg-white">
          <div className="mx-auto max-w-7xl px-6 py-24 sm:py-32">
            <div className="max-w-3xl">
              <SectionEyebrow>Tarifario 2026</SectionEyebrow>
              <h2 className="mt-6 font-display text-4xl leading-[1.05] tracking-tight text-neutral-950 sm:text-6xl">
                Formatos publicitarios.
              </h2>
              <p className="mt-6 text-lg leading-relaxed text-neutral-700">
                Cuatro líneas de productos comerciales con precios abiertos, más paquetes combinados
                para campañas integrales.
              </p>
            </div>

            <div className="mt-16 space-y-6">
              {TARIFAS.map((t) => (
                <div key={t.id} className="overflow-hidden rounded-2xl border border-neutral-900/10 bg-white">
                  <div className="flex flex-wrap items-center gap-4 border-b border-neutral-900/10 bg-neutral-50 px-6 py-5 sm:px-8">
                    <span className="grid h-10 w-10 place-items-center rounded-full bg-neutral-900 font-display text-lg text-white">
                      {t.id}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-display text-xl text-neutral-950 sm:text-2xl">{t.title}</h3>
                      <p className="text-sm text-neutral-500">{t.subtitle}</p>
                    </div>
                  </div>
                  <div className="divide-y divide-neutral-900/10">
                    {t.rows.map(([a, b, c], i) => (
                      <div key={i} className="grid grid-cols-1 gap-2 px-6 py-5 sm:grid-cols-[1.2fr_1.5fr_auto] sm:items-center sm:gap-8 sm:px-8">
                        <div className="font-medium text-neutral-950">{a}</div>
                        <div className="text-sm text-neutral-600">{b}</div>
                        <div className="font-display text-lg text-neutral-950 sm:text-right">{c}</div>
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
                <h3 className="mt-6 font-display text-3xl tracking-tight text-neutral-950 sm:text-5xl">
                  Diseñados para campañas integrales.
                </h3>
              </div>

              <div className="mt-12 grid gap-6 lg:grid-cols-3">
                {PACKAGES.map((p) => (
                  <div
                    key={p.name}
                    className={`relative rounded-2xl border p-8 transition-all ${
                      p.highlight
                        ? "border-transparent bg-neutral-950 text-white shadow-[0_30px_80px_-30px_rgba(0,0,0,0.5)]"
                        : "border-neutral-900/10 bg-white hover:border-neutral-900/25"
                    }`}
                  >
                    {p.highlight && (
                      <span className="absolute -top-3 left-8 rounded-full bg-gradient-to-r from-indigo-500 via-fuchsia-500 to-rose-500 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-white">
                        Más elegido
                      </span>
                    )}
                    <div className={`text-xs font-semibold uppercase tracking-wider ${p.highlight ? "text-white/60" : "text-neutral-500"}`}>
                      {p.name}
                    </div>
                    <div className="mt-6 font-display text-4xl tracking-tight">{p.price}</div>
                    <div className={`mt-2 text-sm ${p.highlight ? "text-white/70" : "text-neutral-600"}`}>{p.tagline}</div>
                    <div className={`my-6 h-px ${p.highlight ? "bg-white/15" : "bg-neutral-900/10"}`} />
                    <ul className="space-y-3">
                      {p.features.map((f) => (
                        <li key={f} className="flex items-start gap-3 text-sm">
                          <Check size={16} className={p.highlight ? "mt-0.5 shrink-0 text-emerald-400" : "mt-0.5 shrink-0 text-emerald-600"} />
                          <span className={p.highlight ? "text-white/90" : "text-neutral-700"}>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              {/* CTA custom */}
              <div className="mt-10 flex flex-wrap items-center justify-between gap-6 rounded-2xl border border-neutral-900/10 bg-neutral-50 p-8 sm:p-10">
                <div className="max-w-xl">
                  <div className="text-xs font-semibold uppercase tracking-wider text-neutral-500">A la medida</div>
                  <div className="mt-2 font-display text-2xl tracking-tight text-neutral-950 sm:text-3xl">
                    ¿Buscas algo distinto? Diseñamos paquetes para campañas especiales.
                  </div>
                </div>
                <a
                  href="mailto:contacto@glamouryestilo.com?subject=Cotización%20caso%20especial"
                  className="inline-flex items-center gap-2 rounded-full bg-neutral-900 px-6 py-3.5 text-sm font-semibold text-white transition-all hover:bg-neutral-800"
                >
                  <Mail size={16} /> Cotizar
                </a>
              </div>

              <p className="mt-6 text-center text-xs text-neutral-400">
                Precios sujetos a cambio. IVA no incluido. Tipo de cambio referencial.
              </p>
              <p className="mt-2 text-center text-[11px] uppercase tracking-wider text-neutral-400">
                Tarifas actualizadas — vigentes desde 2026.
              </p>
            </div>
          </div>
        </section>

        {/* ============ CONTACTO ============ */}
        <section className="relative overflow-hidden border-t border-neutral-900/10 bg-neutral-950 text-white">
          <div className="pointer-events-none absolute inset-0 -z-0">
            <div className="absolute -top-40 left-1/2 h-[500px] w-[900px] -translate-x-1/2 opacity-40 blur-3xl"
              style={{ background: "radial-gradient(ellipse, #6366f1 0%, transparent 60%)" }} />
          </div>
          <div className="relative mx-auto max-w-7xl px-6 py-24 sm:py-32">
            <div className="max-w-3xl">
              <SectionEyebrow dark>Contacto</SectionEyebrow>
              <h2 className="mt-6 font-display text-5xl leading-[1.02] tracking-tight sm:text-7xl">
                Trabajemos<br />
                <span className="italic bg-gradient-to-r from-indigo-300 via-fuchsia-300 to-rose-300 bg-clip-text text-transparent">
                  juntos.
                </span>
              </h2>
              <p className="mt-6 text-lg leading-relaxed text-white/70">
                Cuéntanos qué necesitas. Enviamos propuestas a la medida en menos de 48 horas.
              </p>
            </div>

            <div className="mt-14 grid gap-4 sm:grid-cols-3">
              <ContactCard k="Email" v="contacto@glamouryestilo.com" href="mailto:contacto@glamouryestilo.com" icon={Mail} />
              <ContactCard k="Sitio web" v="glamouryestilo.com" href="https://glamouryestilo.com" icon={Globe} />
              <ContactCard k="Instagram" v="@glamouryestilo.official" href="https://instagram.com/glamouryestilo.official" icon={Instagram} />
            </div>

            <div className="mt-20 flex items-center gap-4 border-t border-white/10 pt-10">
              <img src={logoAsset.url} alt="Glamour & Estilo" className="h-10 w-auto opacity-90" />
              <div className="text-xs uppercase tracking-widest text-white/50">© 2026 Glamour & Estilo</div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

function SectionEyebrow({
  children, icon: Icon, dark,
}: { children: React.ReactNode; icon?: React.ComponentType<{ size?: number; className?: string }>; dark?: boolean }) {
  return (
    <div className={`inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] ${dark ? "text-white/70" : "text-neutral-500"}`}>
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
      className="group flex flex-col justify-between gap-6 rounded-2xl border border-white/15 bg-white/5 p-6 backdrop-blur transition-all hover:-translate-y-0.5 hover:border-white/30 hover:bg-white/10"
    >
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-white/60">
        <Icon size={14} /> {k}
      </div>
      <div className="flex items-end justify-between gap-3">
        <span className="font-display text-lg break-all sm:text-xl">{v}</span>
        <ArrowUpRight size={18} className="shrink-0 text-white/50 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1 group-hover:text-white" />
      </div>
    </a>
  );
}
