import { useEffect, useState } from "react";
import { formatRangeLabel, type MagazineArticle, type MagazineEdition } from "@/lib/magazine";
import { proposeCover, coverSubject } from "@/lib/magazine-cover";
import { DEFAULT_FOCUS, focusFromSrc, focusToObjectPosition } from "@/lib/subject-focus";

/** Degradado dorado del logotipo impreso (oro claro → oro viejo). */
const GOLD_TEXT: React.CSSProperties = {
  background: "linear-gradient(180deg,#F6E3A8 0%,#E0BE6C 38%,#C79B3F 62%,#8B6A24 100%)",
  WebkitBackgroundClip: "text",
  backgroundClip: "text",
  color: "transparent",
  WebkitTextFillColor: "transparent",
};

/**
 * Portada principal de Glamour & Estilo, calcada de la edición impresa:
 * cabecera "GLAMOUR &" + "ESTILO" en didone dorada a todo el ancho,
 * filete con las secciones, nombre de la protagonista a dos tiempos
 * (dorado + marfil) sobre la columna izquierda, llamadas en versalitas
 * y cita en cursiva en la esquina inferior derecha.
 * La fotografía va a sangre y nunca se deforma.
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
  const hero = proposal?.hero;
  const image = edition.cover_image_url || hero?.image || null;
  const subject = hero
    ? coverSubject(hero, edition.cover_theme)
    : { first: "GLAMOUR", last: "& ESTILO", sublines: [], quote: "" };

  const [focus, setFocus] = useState(DEFAULT_FOCUS);
  useEffect(() => {
    if (!image) return;
    let active = true;
    focusFromSrc(image).then((f) => {
      if (active) setFocus(f);
    });
    return () => {
      active = false;
    };
  }, [image]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-ink text-ivory [container-type:size]">
      {/* Fotografía a sangre */}
      {image ? (
        <img
          src={image}
          alt={subject.first}
          className="absolute inset-0 h-full w-full object-cover"
          style={{ objectPosition: focusToObjectPosition(focus) }}
        />
      ) : (
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(120% 85% at 50% 30%, rgba(199,167,107,0.35) 0%, rgba(9,9,9,0.96) 70%, #050505 100%)",
          }}
        />
      )}

      {/* Velos: cabecera, columna izquierda y pie */}
      <div className="absolute inset-x-0 top-0 z-10 h-[34%] bg-gradient-to-b from-ink/90 via-ink/45 to-transparent" />
      <div className="absolute inset-y-0 left-0 z-10 w-[52%] bg-gradient-to-r from-ink/75 via-ink/25 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 z-10 h-[30%] bg-gradient-to-t from-ink/80 via-ink/25 to-transparent" />

      {/* ---------- Cabecera ---------- */}
      <header className="absolute inset-x-0 top-0 z-20 px-[6%] pt-[3.5%] text-center">
        <p
          className="font-display font-semibold leading-none"
          style={{
            ...GOLD_TEXT,
            fontSize: "clamp(0.85rem, 5.6cqw, 3rem)",
            letterSpacing: "0.14em",
          }}
        >
          GLAMOUR&nbsp;&amp;
        </p>
        <p
          className="font-display font-bold leading-[0.82]"
          style={{
            ...GOLD_TEXT,
            fontSize: "clamp(2.6rem, 18cqw, 9rem)",
            letterSpacing: "0.02em",
            marginTop: "-0.04em",
          }}
        >
          ESTILO
        </p>
        <div className="mt-[0.5em] flex items-center justify-center gap-[3%]">
          <span className="h-px flex-1 bg-gradient-to-r from-transparent to-gold/70" />
          <span
            className="whitespace-nowrap font-sans font-medium text-gold"
            style={{ fontSize: "clamp(0.36rem, 1.5cqw, 0.8rem)", letterSpacing: "0.3em" }}
          >
            CELEBRIDADES · BELLEZA
          </span>
          <span className="h-px flex-1 bg-gradient-to-l from-transparent to-gold/70" />
        </div>
      </header>

      {/* ---------- Columna izquierda: protagonista ---------- */}
      <div className="absolute bottom-[9%] left-[6%] z-20 max-w-[46%]">
        <h1
          className="font-display font-bold uppercase leading-[0.9]"
          style={{ fontSize: "clamp(1.1rem, 7.4cqw, 3.6rem)", letterSpacing: "0.01em" }}
        >
          <span className="block" style={GOLD_TEXT}>
            {subject.first}
          </span>
          <span
            className="block font-sans font-extrabold text-ivory"
            style={{ fontSize: "0.62em", letterSpacing: "0.02em", marginTop: "0.06em" }}
          >
            {subject.last}
          </span>
        </h1>

        {subject.sublines.length > 0 && (
          <>
            <div className="mt-[0.9em] h-px w-[38%] bg-gold/70" />
            <ul
              className="mt-[0.8em] space-y-[0.25em] font-sans font-medium uppercase text-ivory/95"
              style={{ fontSize: "clamp(0.5rem, 2.4cqw, 1.1rem)", letterSpacing: "0.09em" }}
            >
              {subject.sublines.map((line, i) => (
                <li key={line} className={i === 2 ? "text-gold-bright" : undefined}>
                  {line}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      {/* ---------- Cita en cursiva ---------- */}
      {subject.quote && (
        <figure className="absolute bottom-[11%] right-[6%] z-20 max-w-[38%] text-right">
          <span
            className="block font-display font-bold leading-none text-gold"
            style={{ fontSize: "clamp(1rem, 5cqw, 2.4rem)" }}
          >
            &ldquo;
          </span>
          <blockquote
            className="font-display italic leading-[1.12] text-ivory"
            style={{ fontSize: "clamp(0.62rem, 3.2cqw, 1.5rem)", textWrap: "balance" }}
          >
            {subject.quote}
            <span className="text-gold">&rdquo;</span>
          </blockquote>
        </figure>
      )}

      {/* ---------- Ornamento y datos de edición ---------- */}
      <div className="absolute inset-x-[6%] bottom-[3%] z-20 flex items-center justify-between gap-[4%]">
        <span
          className="font-sans font-semibold uppercase text-ivory/65"
          style={{ fontSize: "clamp(0.34rem, 1.4cqw, 0.72rem)", letterSpacing: "0.24em" }}
        >
          {formatRangeLabel(edition.range_start, edition.range_end)}
        </span>
        <span
          className="font-display text-gold/80"
          style={{ fontSize: "clamp(0.5rem, 2cqw, 1rem)", letterSpacing: "0.4em" }}
        >
          ❖
        </span>
        <span
          className="font-sans font-semibold uppercase text-gold-bright"
          style={{ fontSize: "clamp(0.34rem, 1.4cqw, 0.72rem)", letterSpacing: "0.24em" }}
        >
          Núm. {String(edition.edition_number).padStart(2, "0")}
        </span>
      </div>
    </div>
  );
}
