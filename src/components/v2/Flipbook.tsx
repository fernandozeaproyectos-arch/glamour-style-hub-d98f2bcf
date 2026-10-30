'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { MagPage } from '@/lib/v2/revista';
import MagSheet from '@/components/v2/MagSheet';

/* Flipbook propio sin dependencias:
   Desktop: dos páginas (como libro); móvil: una página.
   Volteo 3D real (rotateY) con ratón, teclado, flechas y swipe táctil. */

// Tamaño lógico fijo de página: 500×710 (≈ A4). El libro se escala
// completo con transform según el viewport, así el maquetado no cambia.
const LOGI = { w: 500, h: 710 };

/** Índices de página (0-based) del spread dado. */
function sheetsOf(k: number, total: number, single: boolean): { left: number | null; right: number | null } {
  if (single) return { left: null, right: k >= 0 && k < total ? k : null };
  if (k <= 0) return { left: null, right: total > 0 ? 0 : null };
  const left = 2 * k - 1;
  const right = 2 * k;
  return { left: left < total ? left : null, right: right < total ? right : null };
}

function spreadCount(total: number, single: boolean): number {
  if (total === 0) return 1;
  return single ? total : 1 + Math.ceil((total - 1) / 2);
}

/** Una página fija (mitad del libro). */
function HojaCard({ pages, pi, w, h, side, folio }: {
  pages: MagPage[];
  pi: number | null;
  w: number;
  h: number;
  side: 'left' | 'right';
  folio: number;
}) {
  if (pi === null || pi < 0 || pi >= pages.length) {
    return <div className={`absolute top-0 ${side === 'left' ? 'left-0' : 'right-0'}`} style={{ width: w, height: h }} />;
  }
  return (
    <div
      className={`absolute top-0 ${side === 'left' ? 'left-0' : 'right-0'}`}
      style={{ width: w, height: h }}
    >
      <div
        className="bg-[#f7f2e6] relative overflow-hidden shadow-[0_16px_50px_rgba(0,0,0,0.55)]"
        style={{ width: w, height: h }}
      >
        <MagSheet page={pages[pi]} variant="flip" folio={folio} />
      </div>
    </div>
  );
}

export default function Flipbook({ pages, edition, periodLabel }: {
  pages: MagPage[];
  edition: number;
  periodLabel: string;
}) {
  const [scale, setScale] = useState(1);
  const [single, setSingle] = useState(true);
  const [spread, setSpread] = useState(0);
  const [flip, setFlip] = useState<{ dir: 1 | -1; from: number; to: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const zona = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const calc = () => {
      setSingle(window.innerWidth < LOGI.w * 2 + 40);
      const w = window.innerWidth - 20;
      const h = window.innerHeight - 185;
      const s = Math.max(0.35, Math.min(1, w / LOGI.w, h / LOGI.h));
      setScale(Math.round(s * 1000) / 1000);
    };
    calc();
    window.addEventListener('resize', calc);
    return () => window.removeEventListener('resize', calc);
  }, []);

  const spreadMax = spreadCount(pages.length, single);
  const turning = !!flip;

  const doFlip = useCallback((dir: 1 | -1) => {
    if (flip) return;
    const to = spread + dir;
    if (to < 0 || to > spreadMax - 1) return;
    setFlip({ dir, from: spread, to });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setFlip(null);
      setSpread(to);
    }, 670);
  }, [flip, spread, spreadMax]);

  // Teclado
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') doFlip(-1);
      else if (e.key === 'ArrowRight') doFlip(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [doFlip]);

  // Swipe táctil + clic por mitades
  useEffect(() => {
    const zonaEl = zona.current;
    if (!zonaEl) return;
    let x0: number | null = null;
    const down = (e: PointerEvent) => { x0 = e.clientX; };
    const up = (e: PointerEvent) => {
      if (x0 === null) return;
      const dx = e.clientX - x0;
      x0 = null;
      const rect = zonaEl.getBoundingClientRect();
      const x = e.clientX;
      if (Math.abs(dx) < 50) {
        if (x > rect.left + rect.width * 0.65) doFlip(1);
        else if (x < rect.left + rect.width * 0.35) doFlip(-1);
        return;
      }
      doFlip(dx < 0 ? 1 : -1);
    };
    zonaEl.addEventListener('pointerdown', down);
    zonaEl.addEventListener('pointerup', up);
    return () => {
      zonaEl.removeEventListener('pointerdown', down);
      zonaEl.removeEventListener('pointerup', up);
    };
  }, [doFlip]);

  const cur = sheetsOf(spread, pages.length, single);

  const pageLabel = single
    ? `Página ${Math.min(spread + 1, pages.length)} de ${pages.length}`
    : spread === 0
      ? `Portada · ${pages.length - 1} interiores`
      : cur.right === null
        ? `Página ${pages.length} de ${pages.length}`
        : `Páginas ${2 * spread}–${2 * spread + 1} de ${pages.length}`;

  /** Cara de la hoja que gira: null → pliego en blanco (verso). */
  const cara = (pi: number | null) =>
    pi !== null && pi >= 0 && pi < pages.length
      ? <MagSheet page={pages[pi]} variant="flip" folio={pi + 1} />
      : <div className="absolute inset-0 bg-[#efe9d8]" />;

  const leafFrontIdx = flip ? (single ? flip.from : 2 * flip.from) : -1;
  const leafBackIdx = flip
    ? (single
        ? flip.to
        : (flip.dir === 1 ? 2 * flip.from + 1 : 2 * flip.to - 1))
    : -1;

  const origin = flip ? (single ? 'center' : flip.dir === 1 ? 'left' : 'right') : 'center';

  /** Páginas estáticas bajo la hoja en rotación. */
  const under = (() => {
    if (!flip) return { left: null as number | null, right: null as number | null };
    if (single) return { left: null, right: flip.to };
    if (flip.dir === 1) return { left: cur.left, right: 2 * flip.to };
    return { left: 2 * flip.to - 1, right: 2 * flip.from };
  })();

  const rotating = flip && (
    <div
      key={`${flip.dir}-${flip.from}-${flip.to}`}
      className="absolute top-0"
      style={{
        left: flip.dir === 1 && !single ? undefined : 0,
        right: flip.dir === 1 && !single ? 0 : undefined,
        width: LOGI.w,
        height: LOGI.h,
        transformStyle: 'preserve-3d',
        transformOrigin: origin,
        zIndex: 10,
        animation: flip.dir === 1
          ? 'flip-hoja-adelante 660ms cubic-bezier(.24,.12,.28,1) forwards'
          : 'flip-hoja-atras 660ms cubic-bezier(.24,.12,.28,1) forwards',
      }}
    >
      {/* Cara frontal (la que se aleja del lector) */}
      <div
        className="absolute inset-0 overflow-hidden bg-[#f7f2e6]"
        style={{ backfaceVisibility: 'hidden' as const, transform: flip.dir === -1 ? 'rotateY(180deg)' : undefined }}
      >
        {cara(leafFrontIdx)}
      </div>
      {/* Cara trasera (la que queda viéndose al aterrizar) */}
      <div
        className="absolute inset-0 overflow-hidden bg-[#f7f2e6]"
        style={{ backfaceVisibility: 'hidden' as const, transform: flip.dir === 1 ? 'rotateY(180deg)' : undefined }}
      >
        {cara(leafBackIdx)}
      </div>
      {/* Gradiente de repliegue sobre la hoja */}
      <div
        aria-hidden
        className="absolute inset-0 pointer-events-none"
        style={{ background: flip.dir === 1
          ? 'linear-gradient(90deg, rgba(0,0,0,0.30), rgba(0,0,0,0.03) 22%, transparent 45%)'
          : 'linear-gradient(270deg, rgba(0,0,0,0.30), rgba(0,0,0,0.03) 22%, transparent 45%)' }}
      />
    </div>
  );

  return (
    <div className="min-h-[calc(100svh-4rem)] flex flex-col items-center select-none">
      {/* Barra superior: edición + descarga PDF */}
      <div className="w-full max-w-[1100px] mx-auto px-4 pt-4 flex items-center gap-3 flex-wrap">
        <div className="flex-1 min-w-0">
          <p className="text-[10px] uppercase tracking-[0.3em] text-muted">Revista · Glamour & Estilo</p>
          <h1 className="gold-text font-serif text-2xl font-bold leading-tight">
            Nº {edition} <span className="text-muted text-base font-normal">· {periodLabel}</span>
          </h1>
        </div>
        <a
          href="/revista/imprimir?origen=revista"
          target="_blank"
          rel="noopener noreferrer"
          className="bg-[linear-gradient(100deg,#f6e9b6,#ecc95f_40%,#c79a2a_70%,#efdc9e)] text-[#151004] font-extrabold text-[11px] uppercase tracking-[0.1em] px-4 py-2.5 rounded-full hover:brightness-110 transition flex-none"
        >
          ↓ Descargar PDF
        </a>
        <a
          href="/"
          className="text-[11px] uppercase tracking-[0.1em] text-muted border border-line rounded-full px-3.5 py-2.5 hover:text-cream hover:bg-white/5 transition flex-none"
        >
          ← Portal
        </a>
      </div>

      {/* Libro sobre «mesa» de cuero: el lado par de la apertura
          (verso / contraportada) luce como tapa, no como hueco. */}
      <div className="flex-1 w-full flex items-center justify-center py-3 relative" ref={zona}>
        <div
          aria-hidden
          className="absolute inset-0"
          style={{ background: 'radial-gradient(1100px 640px at 50% 38%, #2a2113 0%, #14100a 55%, #0d0b07 100%)' }}
        />
        <div
          aria-hidden
          className="absolute left-1/2 top-6 bottom-6 w-px -translate-x-1/2 hidden md:block"
          style={{ background: 'linear-gradient(180deg, transparent, rgba(212,175,55,0.5), transparent)' }}
        />
      {/* Contenedor escalado: la caja de layout mide lo mismo que el libro dibujado */}
      <div
        className="relative"
        style={{ width: (single ? LOGI.w : LOGI.w * 2) * scale, height: LOGI.h * scale }}
      >
        <div
          className="relative"
          style={{
            width: single ? LOGI.w : LOGI.w * 2,
            height: LOGI.h,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            perspective: '2600px',
            transformStyle: 'preserve-3d',
          }}
        >
          {/* Páginas estáticas de fondo durante el volteo */}
          {flip ? (
            <>
              <HojaCard pages={pages} pi={under.left} w={LOGI.w} h={LOGI.h} side="left" folio={(under.left ?? 0) + 1} />
              <HojaCard pages={pages} pi={under.right} w={LOGI.w} h={LOGI.h} side="right" folio={(under.right ?? 0) + 1} />
            </>
          ) : (
            <>
              <HojaCard pages={pages} pi={cur.left} w={LOGI.w} h={LOGI.h} side="left" folio={(cur.left ?? 0) + 1} />
              <HojaCard pages={pages} pi={cur.right} w={LOGI.w} h={LOGI.h} side="right" folio={(cur.right ?? 0) + 1} />
            </>
          )}

          {/* Hoja en rotación */}
          {rotating}
        </div>
      </div>
      </div>

      {/* Barra inferior: navegación */}
      <div className="w-full max-w-[1100px] mx-auto px-4 pb-4 flex items-center justify-center gap-3">
        <button
          onClick={() => doFlip(-1)}
          disabled={spread <= 0 || turning}
          className={`w-11 h-11 rounded-full border border-line-gold text-gold hover:bg-white/5 transition text-xl ${spread <= 0 || turning ? 'opacity-50' : ''}`}
          aria-label="Página anterior"
        >
          ‹
        </button>
        <span className="text-[11px] uppercase tracking-[0.18em] text-muted min-w-[210px] text-center">
          {pageLabel}
        </span>
        <button
          onClick={() => doFlip(1)}
          disabled={spread >= spreadMax - 1 || turning}
          className={`w-11 h-11 rounded-full border border-line-gold text-gold hover:bg-white/5 transition text-xl ${spread >= spreadMax - 1 || turning ? 'opacity-50' : ''}`}
          aria-label="Página siguiente"
        >
          ›
        </button>
      </div>

      <p className="text-center text-[10px] text-faint pb-4 md:hidden">
        Desliza las páginas con el dedo o toca los bordes
      </p>

      <style>{`
        @keyframes flip-hoja-adelante {
          from { transform: rotateY(0deg); }
          to   { transform: rotateY(-180deg); }
        }
        @keyframes flip-hoja-atras {
          from { transform: rotateY(-180deg); }
          to   { transform: rotateY(0deg); }
        }
      `}</style>
    </div>
  );
}
