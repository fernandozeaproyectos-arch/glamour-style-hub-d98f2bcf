import type { ReactNode } from 'react';
import type { MagBlock, MagPage } from '@/lib/v2/revista';

/* Hoja de la revista: se usa tanto en el flipbook (~500 px) como en
   la versión imprimible A4 (794 px). 'variant' ajusta la escala tipográfica. */

type Variant = 'flip' | 'print';

const S = {
  flip: {
    page: 'p-5',
    kicker: 'text-[8.5px] tracking-[0.28em]',
    h2: 'text-[17.5px] leading-[1.15]',
    lead: 'text-[11.5px] leading-[1.45]',
    p: 'text-[10.6px] leading-[1.52]',
    quote: 'text-[13px] leading-[1.35]',
    note: 'text-[9px]',
    folio: 'text-[8px]',
    colofon: 'text-[8.5px]',
    sumario: 'text-[22px]',
    entry: 'text-[11px]',
    carta: 'text-[10.5px] leading-[1.55]',
  },
  print: {
    page: 'p-11',
    kicker: 'text-[12px] tracking-[0.28em]',
    h2: 'text-[30px] leading-[1.12]',
    lead: 'text-[19px] leading-[1.42]',
    p: 'text-[17px] leading-[1.6]',
    quote: 'text-[23px] leading-[1.3]',
    note: 'text-[14px]',
    folio: 'text-[12px]',
    colofon: 'text-[13px]',
    sumario: 'text-[40px]',
    entry: 'text-[19px]',
    carta: 'text-[18px] leading-[1.55]',
  },
};

const INK = 'text-[#1a1408]';
const GOLD = 'text-[#a3841f]';
const HAIR = 'bg-[#1a1408]/20';

function Image({ src, alt, variant }: { src: string; alt: string; variant: Variant }) {
  return (
    <figure className="my-2.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        className="w-full object-cover border border-[#1a1408]/25"
        style={{ maxHeight: variant === 'print' ? 300 : 190 }}
      />
    </figure>
  );
}

function Cover({ page, variant }: { page: Extract<MagPage, { kind: 'cover' }>; variant: Variant }) {
  const wide = variant === 'print';
  const ribbon = wide ? 'text-[13px] px-5 py-2' : 'text-[9px] px-3 py-1.5';
  const logoW = wide ? 'w-[420px]' : 'w-[58%]';
  const teaser = wide ? 'text-[15px]' : 'text-[10.5px]';
  const tag = wide ? 'text-[15px]' : 'text-[11px]';
  return (
    <div className="absolute inset-0 overflow-hidden bg-[#0d0b07] flex flex-col">
      {page.featuredImg ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={page.featuredImg}
          alt="Portada"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-85"
        />
      ) : (
        <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_0%,#2a2110_0%,#0d0b07_70%)]" />
      )}
      {/* gradiente inferior para legibilidad */}
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(13,11,7,0.72)_0%,rgba(13,11,7,0.05)_30%,rgba(13,11,7,0.06)_55%,rgba(13,11,7,0.88)_100%)]" />

      {/* cinta superior: edición + periodo */}
      <div className="relative flex items-center justify-between gap-2">
        <span className={`${ribbon} bg-[#d4af37] text-[#151004] font-extrabold uppercase tracking-[0.18em]`}>
          Edición Nº {page.edition}
        </span>
        <span className={`${ribbon} border border-[#d4af37]/60 text-[#f4efe3] uppercase tracking-[0.2em]`}>
          {page.periodLabel}
        </span>
      </div>

      {/* sección de la historia destacada */}
      <div className="relative mt-2 text-center">
        <span className={`${tag} inline-block border border-[#d4af37]/70 text-[#f3df96] uppercase tracking-[0.35em] px-3 py-1`}>
          {page.featuredKicker}
        </span>
      </div>

      {/* LOGO centrado y «transparente» por mezcla: el fondo negro
          del PNG se disuelve sobre la persona destacada (blend screen). */}
      <div className="relative flex-1 flex flex-col items-center justify-center pointer-events-none">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo-glamour-estilo.png"
          alt="Glamour & Estilo"
          className={`${logoW} max-w-[80%]`}
          style={{ mixBlendMode: 'screen' }}
        />
        <div className="mt-2 flex items-center gap-3">
          <span className={`${wide ? 'w-16' : 'w-8'} h-px bg-[#d4af37]/70`} />
          <span className={`${tag} text-[#f4efe3] uppercase tracking-[0.5em]`}>La revista</span>
          <span className={`${wide ? 'w-16' : 'w-8'} h-px bg-[#d4af37]/70`} />
        </div>
      </div>

      {/* pie: hasta 3 titulares, apenas */}
      <div className="relative px-5 pb-4">
        <div className="flex items-center gap-2 mb-1.5">
          <span className={`${wide ? 'text-[11px]' : 'text-[8px]'} ${GOLD} uppercase tracking-[0.3em] font-bold`}>En esta edición</span>
          <span className="h-px flex-1 bg-[#d4af37]/40" />
        </div>
        {page.teasers.map((t, i) => (
          <p key={i} className={`${teaser} text-[#f4efe3]/95 font-serif italic leading-snug mb-1`}>
            <span className={`${GOLD} not-italic mr-1.5`}>—</span>{t}
          </p>
        ))}
      </div>
    </div>
  );
}

function Contents({ page, variant }: { page: Extract<MagPage, { kind: 'contents' }>; variant: Variant }) {
  const s = S[variant];
  const isPrint = variant === 'print';
  return (
    <div className={`absolute inset-0 ${s.page} ${INK} bg-[#f7f2e6] flex flex-col`}>
      <div className="text-center">
        <p className={`${s.kicker} ${GOLD} font-bold uppercase`}>revista quincenal · edición nº {page.edition}</p>
        <h1 className={`${s.sumario} font-serif font-bold mt-1`}>Sumario</h1>
        <p className={`${s.note} text-[#1a1408]/60 uppercase tracking-[0.2em] mt-1`}>{page.periodLabel}</p>
      </div>
      <div className={`h-[2px] mx-auto mt-3 mb-4 w-full ${'bg-[#d4af37]/60'}`} />

      {/* Entradas a DOS columnas: 18 notas sin recortar la carta y sin
          dejar la mitad de la página vacía (estilo sumario de revista). */}
      <div className="flex-1 min-h-0 relative mt-1">
        <div
          className="absolute inset-0 overflow-hidden"
          style={{ columns: 2, columnGap: '1.6rem', columnFill: 'auto' }}
        >
          {page.entries.map((e) => (
            <div key={e.slug} className="flex items-baseline gap-1.5 mb-[0.6em] break-inside-avoid">
              <span className={`${s.note} ${GOLD} font-bold uppercase tracking-[0.1em] flex-none`}>{e.kicker}</span>
              <span className={`${s.entry} font-serif font-semibold leading-snug`}>{e.title}</span>
              <span className="flex-1 border-b border-dotted border-[#1a1408]/30 translate-y-[-3px]" />
              <span className={`${s.entry} ${GOLD} font-bold flex-none`}>{e.page}</span>
            </div>
          ))}
        </div>
      </div>

      <div className={`${isPrint ? 'mt-6' : 'mt-3'} border-l-2 border-[#d4af37] pl-3`}>
        <p className={`${s.kicker} ${GOLD} font-bold uppercase`}>de la redacción</p>
        <p className={`${s.carta} font-serif mt-1.5 text-justify`}>{page.carta}</p>
      </div>
    </div>
  );
}

function Editorial({ page, variant, folio }: { page: Extract<MagPage, { kind: 'editorial' }>; variant: Variant; folio: number }) {
  const s = S[variant];
  const cols = variant === 'print' ? 3 : 2;

  const children: ReactNode[] = [];
  const colofon = page.blocks.find((b) => b.k === 'colofon') as MagBlock | undefined;
  page.blocks.forEach((b, i) => {
    if (b.k === 'colofon') return;
    switch (b.k) {
      case 'kicker':
        children.push(
          <p key={i} className={`${s.kicker} ${GOLD} font-extrabold uppercase`}>{b.t}</p>,
        );
        break;
      case 'h2':
        children.push(
          <h2 key={i} className={`${s.h2} font-serif font-bold mb-1.5 ${INK}`}>{b.t}</h2>,
        );
        break;
      case 'lead':
        children.push(
          <p key={i} className={`${s.lead} font-serif font-semibold mb-2 ${INK} text-justify`}>{b.t}</p>,
        );
        break;
      case 'img':
        children.push(<Image key={i} src={b.src} alt={b.alt} variant={variant} />);
        break;
      case 'quote':
        children.push(
          <blockquote key={i} className={`${s.quote} font-serif italic my-2 pl-2 border-l-2 border-[#a3841f] ${INK}`}>
            <span className={`mr-1 ${GOLD} not-italic font-bold`}>“</span>{b.t}
          </blockquote>,
        );
        break;
      case 'p':
        if (b.t.startsWith('◆ ')) {
          children.push(
            <p key={i} className={`${s.p} ${INK} mb-2 flex gap-1.5 break-inside-avoid`}>
              <span className={`${GOLD}`}>◆</span>
              <span className={`flex-1 font-serif text-justify`}>{b.t.slice(2)}</span>
            </p>,
          );
        } else {
          children.push(
            <p key={i} className={`${s.p} ${INK} text-justify font-serif mb-2`}>{b.t}</p>,
          );
        }
        break;
      case 'note':
        children.push(
          <p key={i} className={`${s.note} ${GOLD} italic mb-1 font-serif`}>{b.t}</p>,
        );
        break;
      case 'sep':
        children.push(
          <div key={i} className="text-center my-2">
            <span className={`${GOLD} text-[11px]`}>✦</span>
          </div>,
        );
        break;
    }
  });

  return (
    <div className={`absolute inset-0 ${s.page} bg-[#f7f2e6] flex flex-col overflow-hidden ${INK}`}>
      {/* Flujo único en columnas: titulares, fotos y texto conviven como en
          una revista impresa — sin saltos huérfanos ni espacios vacíos. */}
      <div className="flex-1 min-h-0 relative">
        <div
          className="absolute inset-0 overflow-hidden"
          style={{ columns: cols, columnGap: '1.15rem', columnFill: 'auto', columnRule: '1px solid rgba(26,20,8,0.16)' }}
        >
          {children}
        </div>
      </div>
      {/* Colofón: banda a lo ancho, fuera del multicol (el column-span
          dentro de columnas de altura fija distorsiona el flujo). */}
      {colofon?.k === 'colofon' && (
        <div className="mt-1.5 pt-1.5 border-t border-[#a3841f]/50 text-center flex-none">
          <p className={`${s.colofon} ${GOLD} font-bold uppercase tracking-[0.2em]`}>{colofon.t.split('—')[0]}</p>
          <p className={`${s.note} text-[#1a1408]/60 mt-0.5`}>{colofon.t.split('—')[1]?.trim()}</p>
        </div>
      )}
      <div className="flex items-center gap-2 pt-1.5 flex-none">
        <span className={`${s.folio} text-[#1a1408]/50 uppercase tracking-[0.18em] flex-none`}>Glamour & Estilo</span>
        <span className={`h-px flex-1 ${HAIR}`} />
        <span className={`${s.folio} ${GOLD} font-bold flex-none`}>{folio}</span>
      </div>
    </div>
  );
}

export default function MagSheet({
  page,
  variant,
  folio,
}: {
  page: MagPage;
  variant: Variant;
  folio: number;
}) {
  if (page.kind === 'cover') return <Cover page={page} variant={variant} />;
  if (page.kind === 'contents') return <Contents page={page} variant={variant} />;
  return <Editorial page={page} variant={variant} folio={folio} />;
}
