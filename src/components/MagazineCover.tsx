import logoBrand from "@/assets/brand/logo-rect.png.asset.json";
import { categories } from "@/data/news";
import { formatRangeLabel, type MagazineArticle, type MagazineEdition } from "@/lib/magazine";
import { proposeCover, coverHeadline } from "@/lib/magazine-cover";

const catName = (slug: string) => categories.find((c) => c.slug === slug)?.name ?? slug;

/**
 * Portada editorial de Glamour & Estilo: negro profundo, fotografía a sangre
 * y jerarquía tipográfica propia de una revista de moda (Playfair Display
 * para el titular, versalitas espaciadas para los datos de edición).
 * La imagen nunca se deforma (object-cover) y respeta zonas de seguridad
 * fijas para no cortar rostros ni comprometer la legibilidad del texto.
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
    <div className="relative h-full w-full overflow-hidden bg-ink text-ivory">
      {/* Fotografía a sangre: ocupa todo el lienzo de portada */}
      {image && (
        <img
          src={image}
          alt={headline}
          className="absolute inset-0 h-full w-full object-cover object-[center_22%]"
        />
      )}
      {/* Degradado para asegurar contraste del texto sobre la fotografía */}
      <div className="absolute inset-0 bg-gradient-to-b from-ink/80 via-ink/10 to-ink/95" />
      <div className="absolute inset-0 bg-gradient-to-t from-ink via-transparent to-transparent" />

      {/* Cabecera: logotipo superior centrado */}
      <header className="absolute inset-x-0 top-0 z-10 flex flex-col items-center pt-[6%]">
        <img
          src={logoBrand.url}
          alt="Glamour & Estilo"
          className="h-[7%] max-h-12 w-auto object-contain"
          style={{ filter: "drop-shadow(0 6px 18px rgba(0,0,0,0.55))" }}
        />
        <p className="mt-2 font-sans text-[0.5rem] font-semibold uppercase tracking-[0.42em] text-gold-bright">
          Glamour &amp; Estilo
        </p>
      </header>

      {/* Bloque tipográfico principal */}
      <div className="absolute inset-x-0 bottom-0 z-30 px-[8%] pb-[7%]">
        <p className="font-sans text-[0.52rem] font-semibold uppercase tracking-[0.34em] text-gold-bright">
          {kicker}
        </p>
        <h1
          className="mt-2 font-display font-semibold leading-[0.98] tracking-[-0.01em] text-ivory"
          style={{ fontSize: "clamp(1.7rem, 6cqw, 3.1rem)", textWrap: "balance" }}
        >
          {headline}
        </h1>
        <div className="mt-3 h-px w-16 bg-gold" />

        {/* Llamadas secundarias: hasta 4, sin repetir la principal */}
        {lines.length > 0 && (
          <ul className="mt-5 space-y-1.5 border-l border-gold/40 pl-3">
            {lines.map((a) => (
              <li key={a.slug} className="flex items-baseline gap-2">
                <span className="w-[64px] shrink-0 truncate font-sans text-[0.44rem] font-semibold uppercase tracking-[0.2em] text-gold">
                  {catName(a.category)}
                </span>
                <span className="text-[0.72rem] leading-snug text-ivory/85 line-clamp-1">
                  {coverHeadline(a.title, 52)}
                </span>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-6 flex items-end justify-between border-t border-gold/25 pt-3">
          <p className="font-sans text-[0.48rem] font-semibold uppercase tracking-[0.24em] text-ivory/60">
            Revista quincenal · {formatRangeLabel(edition.range_start, edition.range_end)}
          </p>
          <p className="font-sans text-[0.48rem] font-semibold uppercase tracking-[0.24em] text-gold-bright">
            Núm. {String(edition.edition_number).padStart(2, "0")}
          </p>
        </div>
      </div>
    </div>
  );
}
