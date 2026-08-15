import logoBrand from "@/assets/brand/logo-rect.png.asset.json";
import { categories } from "@/data/news";
import { formatRangeLabel, type MagazineArticle, type MagazineEdition } from "@/lib/magazine";
import { proposeCover, coverHeadline } from "@/lib/magazine-cover";

const catName = (slug: string) => categories.find((c) => c.slug === slug)?.name ?? slug;

/**
 * Portada editorial: logotipo centrado arriba, fotografía dominante en una capa
 * por delante del logotipo (efecto 3D) y jerarquía tipográfica de revista.
 * La imagen nunca se deforma (object-cover) y se alinea al tercio superior
 * para no cortar rostros; las zonas de seguridad son márgenes fijos.
 */
export function MagazineCover({
  edition,
  articles,
  variant = 0,
}: {
  edition: MagazineEdition;
  articles: MagazineArticle[];
  variant?: number;
}) {
  const proposal = proposeCover(articles, variant);
  const manualImage = edition.cover_image_url;
  const hero = proposal?.hero;
  const image = manualImage || hero?.image || null;
  const headline = edition.cover_theme
    ? coverHeadline(edition.cover_theme)
    : (proposal?.headline ?? edition.title);
  const kicker = hero ? catName(hero.category) : "Edición especial";
  const lines = (proposal?.coverlines ?? []).slice(0, 4);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0a1020] text-white">
      {/* Fondo tipográfico y textura de papel prensa */}
      <div className="absolute inset-0 bg-[radial-gradient(120%_80%_at_50%_0%,#16234a_0%,#0a1020_60%,#05080f_100%)]" />
      <div className="absolute inset-x-0 top-0 h-[46%] opacity-[0.07] [background-image:repeating-linear-gradient(90deg,transparent_0_6px,#fff_6px_7px)]" />

      {/* Cabecera: logotipo superior centrado */}
      <header className="absolute inset-x-0 top-0 z-10 flex flex-col items-center pt-[5%]">
        <img
          src={logoBrand.url}
          alt="Sinergia Empresarial"
          className="h-[8%] max-h-14 w-auto object-contain"
          style={{ filter: "drop-shadow(0 6px 18px rgba(0,0,0,0.45))" }}
        />
      </header>

      {/* Fotografía dominante: capa por delante del logotipo (efecto 3D) */}
      {image && (
        <div className="absolute inset-x-0 top-[11%] bottom-[30%] z-20">
          <div
            className="relative mx-[7%] h-full"
            style={{ filter: "drop-shadow(0 34px 60px rgba(0,0,0,0.62))" }}
          >
            <img
              src={image}
              alt={headline}
              className="h-full w-full rounded-[2px] object-cover object-[center_28%]"
            />
            {/* Fundido inferior para que la tipografía nazca de la fotografía */}
            <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#0a1020] via-[#0a1020]/70 to-transparent" />
            <div className="absolute left-0 top-0 h-[3px] w-[22%] bg-brand" />
          </div>
        </div>
      )}

      {/* Bloque tipográfico principal */}
      <div className="absolute inset-x-0 bottom-0 z-30 px-[7%] pb-[6%]">
        <p className="font-mono text-[0.52rem] uppercase tracking-[0.34em] text-brand">{kicker}</p>
        <h1
          className="mt-2 font-display font-semibold leading-[0.98] tracking-[-0.015em] text-white"
          style={{ fontSize: "clamp(1.4rem, 5.1cqw, 2.6rem)", textWrap: "balance" }}
        >
          {headline}
        </h1>
        <div className="mt-3 h-[2px] w-14 bg-brand" />

        {/* Llamadas secundarias: 3 a 5, sin repetir la principal */}
        {lines.length > 0 && (
          <ul className="mt-4 space-y-1.5 border-l border-white/15 pl-3">
            {lines.map((a) => (
              <li key={a.slug} className="flex items-baseline gap-2">
                <span className="w-[64px] shrink-0 truncate font-mono text-[0.46rem] uppercase tracking-[0.2em] text-brand/90">
                  {catName(a.category)}
                </span>
                <span className="text-[0.72rem] leading-snug text-white/80 line-clamp-1">
                  {coverHeadline(a.title, 52)}
                </span>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-5 flex items-end justify-between border-t border-white/15 pt-3">
          <p className="font-mono text-[0.5rem] uppercase tracking-[0.2em] text-white/55">
            Revista quincenal · {formatRangeLabel(edition.range_start, edition.range_end)}
          </p>
          <p className="font-mono text-[0.5rem] uppercase tracking-[0.2em] text-white/40">
            Núm. {String(edition.edition_number).padStart(2, "0")}
          </p>
        </div>
      </div>
    </div>
  );
}
