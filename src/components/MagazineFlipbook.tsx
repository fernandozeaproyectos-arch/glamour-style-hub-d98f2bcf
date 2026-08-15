import { forwardRef, useEffect, useMemo, useRef, useState } from "react";
import HTMLFlipBookRaw from "react-pageflip";

const HTMLFlipBook = HTMLFlipBookRaw as unknown as React.ComponentType<any>;
import { Link } from "@tanstack/react-router";
import logoBrand from "@/assets/brand/logo-rect.png.asset.json";
import { categories } from "@/data/news";
import { formatRangeLabel, type MagazineArticle, type MagazineEdition } from "@/lib/magazine";
import { type MagazineAd } from "@/lib/magazine-ads";
import { buildFlow, type FlowBlock } from "@/lib/magazine-layout";
import { MagazineCover } from "@/components/MagazineCover";
import { ChevronLeft, ChevronRight, ArrowUpRight, Maximize2, Minimize2, Quote, ZoomIn, ZoomOut } from "lucide-react";

const clampZoom = (v: number) => Math.min(2.5, Math.max(1, Number(v.toFixed(2))));

const catName = (slug: string) => categories.find((c) => c.slug === slug)?.name ?? slug;

const Page = forwardRef<HTMLDivElement, { children: React.ReactNode; className?: string }>(
  function Page({ children, className = "" }, ref) {
    return (
      <div ref={ref} className={`bg-white overflow-hidden [container-type:inline-size] ${className}`}>
        <div className="h-full w-full">{children}</div>
      </div>
    );
  },
);

function IndexPage({
  articles,
  edition,
  startPageOf,
}: {
  articles: MagazineArticle[];
  edition: MagazineEdition;
  startPageOf: Record<string, number>;
}) {
  const lead = articles[0];
  const rest = articles.slice(1, 7);
  return (
    <div className="h-full w-full px-8 py-9 flex flex-col bg-[#fbfaf7]">
      <div className="flex items-baseline justify-between">
        <p className="font-mono text-[0.55rem] uppercase tracking-[0.32em] text-brand-deep">
          Sumario
        </p>
        <p className="font-mono text-[0.5rem] uppercase tracking-[0.2em] text-muted-foreground">
          Núm. {String(edition.edition_number).padStart(2, "0")}
        </p>
      </div>
      <div className="mt-2 h-[2px] w-full bg-ink/85" />

      {lead && (
        <div className="mt-5 border-b border-ink/10 pb-4">
          <p className="font-mono text-[0.5rem] uppercase tracking-[0.24em] text-brand-deep">
            Portada · pág. {String(startPageOf[lead.slug] ?? 3).padStart(2, "0")}
          </p>
          <p className="mt-1.5 font-display text-[1.05rem] font-semibold leading-snug text-ink">
            {lead.title}
          </p>
        </div>
      )}

      <ol className="mt-4 flex-1 min-h-0 space-y-2.5 overflow-hidden">
        {rest.map((a) => (
          <li key={a.slug} className="flex gap-3 items-baseline">
            <span className="font-mono text-[0.6rem] text-brand-deep w-6 shrink-0 tabular-nums">
              {String(startPageOf[a.slug] ?? 0).padStart(2, "0")}
            </span>
            <span className="min-w-0">
              <span className="block font-mono text-[0.45rem] uppercase tracking-[0.22em] text-muted-foreground">
                {catName(a.category)}
              </span>
              <span className="block text-[0.8rem] leading-snug text-ink line-clamp-2">
                {a.title}
              </span>
            </span>
          </li>
        ))}
      </ol>

      <p className="mt-auto pt-4 font-mono text-[0.48rem] uppercase tracking-[0.22em] text-muted-foreground">
        {formatRangeLabel(edition.range_start, edition.range_end)} · sinergiaempresarial.mx
      </p>
    </div>
  );
}

const AD_THEME: Record<string, { bg: string; accent: string; text: string; sub: string }> = {
  ink: { bg: "bg-[#0a1020]", accent: "text-brand", text: "text-white", sub: "text-white/65" },
  gold: { bg: "bg-[#12100b]", accent: "text-[#d8b567]", text: "text-white", sub: "text-white/60" },
  sport: { bg: "bg-[#0c1a14]", accent: "text-[#5fd6a4]", text: "text-white", sub: "text-white/60" },
  glam: { bg: "bg-[#1a0f16]", accent: "text-[#e8a9c4]", text: "text-white", sub: "text-white/60" },
  paper: { bg: "bg-[#f4f1ea]", accent: "text-brand-deep", text: "text-ink", sub: "text-muted-foreground" },
};

function AdBlock({ ad, height }: { ad: MagazineAd; height: number }) {
  const t = AD_THEME[ad.theme ?? "ink"] ?? AD_THEME.ink;
  const big = height >= 0.45;
  const mid = height >= 0.3;

  return (
    <a
      href={ad.url}
      target="_blank"
      rel="noopener noreferrer"
      style={{ height: `${height * 100}%`, flexShrink: 0 }}
      className={`relative block w-full overflow-hidden ${t.bg} ${t.text}`}
    >
      {ad.image_url ? (
        <>
          <img
            src={ad.image_url}
            alt={ad.name}
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/10" />
        </>
      ) : (
        <>
          <div className="absolute inset-0 opacity-[0.09] [background-image:repeating-linear-gradient(135deg,transparent_0_9px,currentColor_9px_10px)]" />
          <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-current opacity-[0.06]" />
        </>
      )}

      <div className={`relative h-full flex flex-col ${big ? "justify-between" : "justify-end"} p-6`}>
        {big && (
          <div className="flex items-center justify-between">
            <p className={`font-mono text-[0.48rem] uppercase tracking-[0.32em] ${t.accent}`}>
              {ad.kicker}
            </p>
            <p className="font-mono text-[0.42rem] uppercase tracking-[0.24em] opacity-45">
              {ad.house ? "Espacio institucional" : "Publicidad"}
            </p>
          </div>
        )}

        <div>
          {!big && (
            <p className={`font-mono text-[0.44rem] uppercase tracking-[0.28em] ${t.accent}`}>
              {ad.house ? ad.kicker : "Publicidad"}
            </p>
          )}
          <p
            className="mt-2 font-display font-semibold leading-[1.05] tracking-[-0.01em]"
            style={{ fontSize: big ? "clamp(1.1rem,4.4cqw,1.9rem)" : mid ? "1.05rem" : "0.9rem" }}
          >
            {ad.headline}
          </p>
          {ad.body && mid && (
            <p className={`mt-2.5 text-[0.72rem] leading-relaxed ${t.sub} max-w-[42ch]`}>{ad.body}</p>
          )}

          {big && ad.facts?.length ? (
            <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 border-t border-current/15 pt-3">
              {ad.facts.map((f) => (
                <li key={f} className={`font-mono text-[0.46rem] uppercase tracking-[0.2em] ${t.sub}`}>
                  {f}
                </li>
              ))}
            </ul>
          ) : null}

          <div className="mt-4 flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border border-current/25 px-3 py-1 font-mono text-[0.5rem] uppercase tracking-[0.18em] ${t.accent}`}
            >
              {ad.cta} <ArrowUpRight className="h-2.5 w-2.5" />
            </span>
          </div>
        </div>
      </div>
    </a>
  );
}

function FillerBlockView({ block }: { block: Extract<FlowBlock, { kind: "filler" }> }) {
  if (block.variant === "quote") {
    return (
      <div
        style={{ height: `${block.height * 100}%`, flexShrink: 0 }}
        className="w-full overflow-hidden bg-[#f4f1ea] px-9 py-4 flex flex-col justify-center border-t border-ink/10"
      >
        <Quote className="h-4 w-4 shrink-0 text-brand-deep" />
        <p className="mt-2 line-clamp-2 font-display text-[0.95rem] leading-snug text-ink italic">
          {block.text}
        </p>
        <p className="mt-2 truncate font-mono text-[0.5rem] uppercase tracking-[0.24em] text-muted-foreground">
          {block.source}
        </p>
      </div>
    );
  }
  return (
    <div
      style={{ height: `${block.height * 100}%`, flexShrink: 0 }}
      className="w-full overflow-hidden bg-ink text-white px-9 py-5 flex flex-col justify-center"
    >
      <p className="font-mono text-[0.48rem] uppercase tracking-[0.3em] text-brand">
        El dato · {block.source}
      </p>
      <p className="mt-2.5 text-[0.85rem] leading-relaxed text-white/80 line-clamp-4">
        {block.text}
      </p>
    </div>
  );
}

function ArticleBlock({ block, solo = false }: { block: Extract<FlowBlock, { kind: "article" }>; solo?: boolean }) {
  const { article } = block;
  const lead = block.dropCap;
  return (
    <div
      className="flex min-h-0 flex-col overflow-hidden bg-white"
      style={
        solo
          ? { height: "100%" }
          : { flexBasis: `${block.height * 100}%`, flexGrow: 1, flexShrink: 1 }
      }
    >
      {block.withImage && article.image && (
        <figure className="relative h-[38%] w-full overflow-hidden bg-muted shrink-0">
          <img
            src={article.image}
            alt={article.title}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover object-[center_32%]"
          />
          <figcaption className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/70 to-transparent px-7 pb-2 pt-8">
            <span className="font-mono text-[0.44rem] uppercase tracking-[0.24em] text-white/80">
              {catName(article.category)}
            </span>
          </figcaption>
        </figure>
      )}
      <div className="flex-1 min-h-0 px-7 py-5 flex flex-col">
        {block.continued ? (
          <p className="truncate font-mono text-[0.5rem] uppercase tracking-[0.22em] text-muted-foreground border-b border-ink/10 pb-2">
            {article.title.slice(0, 34)} · viene de la pág. {block.continuesFrom}
          </p>
        ) : (
          <>
            <span className="font-mono text-[0.52rem] uppercase tracking-[0.28em] text-brand-deep">
              {catName(article.category)}
            </span>
            <h2
              className="mt-2 font-display font-semibold leading-[1.02] tracking-[-0.012em] text-ink"
              style={
                {
                  fontSize: lead ? "clamp(1.2rem,4.6cqw,1.9rem)" : "clamp(1rem,3.6cqw,1.35rem)",
                  textWrap: "balance",
                } as React.CSSProperties
              }
            >
              {article.title}
            </h2>
            <div className="mt-2.5 flex items-center gap-2">
              <span className="h-[2px] w-6 bg-brand" />
              <p className="font-mono text-[0.5rem] uppercase tracking-[0.18em] text-muted-foreground">
                {article.author}
              </p>
            </div>
          </>
        )}
        <div
          className={`mt-3 flex-1 min-h-0 overflow-hidden gap-6 text-[0.78rem] leading-[1.6] text-ink/75 text-justify hyphens-auto ${
            block.columns === 2 ? "columns-2" : "columns-1"
          }`}
          lang="es"
        >
          {block.paragraphs.map((p, i) => (
            <p
              key={i}
              className={`mb-2.5 ${
                lead && i === 0
                  ? "first-letter:float-left first-letter:mr-2 first-letter:mt-1 first-letter:font-display first-letter:text-[2.6rem] first-letter:leading-[0.78] first-letter:font-semibold first-letter:text-brand-deep"
                  : ""
              }`}
            >
              {p}
            </p>
          ))}
        </div>
        {block.last && (
          <Link
            to="/articulo/$slug"
            params={{ slug: article.slug }}
            className="mt-2 inline-flex items-center gap-1 text-[0.62rem] font-semibold text-brand-deep hover:underline"
          >
            Ver en la web <ArrowUpRight className="h-3 w-3" />
          </Link>
        )}
      </div>
    </div>
  );
}

function BackPage() {
  return (
    <div className="h-full w-full bg-[#0a1020] text-white p-10 flex flex-col justify-between">
      <div className="absolute inset-0 opacity-[0.06] [background-image:repeating-linear-gradient(90deg,transparent_0_7px,#fff_7px_8px)]" />
      <div className="relative flex flex-col items-center pt-6">
        <img src={logoBrand.url} alt="Sinergia Empresarial" className="h-12 w-auto object-contain" />
        <p className="mt-4 font-mono text-[0.5rem] uppercase tracking-[0.34em] text-brand">
          Sinergia Empresarial en Acción
        </p>
      </div>
      <div className="relative text-center">
        <p className="font-display text-xl leading-snug text-white/90 max-w-[24ch] mx-auto">
          Las decisiones empresariales empiezan por estar bien informado.
        </p>
        <div className="mx-auto mt-5 h-[2px] w-12 bg-brand" />
      </div>
      <p className="relative text-center font-mono text-[0.5rem] uppercase tracking-[0.24em] text-white/45">
        sinergiaempresarial.mx
      </p>
    </div>
  );
}

export default function MagazineFlipbook({
  edition,
  articles,
  ads = [],
}: {
  edition: MagazineEdition;
  articles: MagazineArticle[];
  ads?: MagazineAd[];
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const bookRef = useRef<any>(null);
  const [size, setSize] = useState({ w: 420, h: 594 });
  const [portrait, setPortrait] = useState(false);
  const [page, setPage] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const pinchRef = useRef<{ dist: number; zoom: number } | null>(null);

  const onTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 2) return;
    const [a, b] = [e.touches[0], e.touches[1]];
    pinchRef.current = {
      dist: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
      zoom,
    };
  };

  const onTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length !== 2 || !pinchRef.current) return;
    const [a, b] = [e.touches[0], e.touches[1]];
    const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    setZoom(clampZoom(pinchRef.current.zoom * (dist / pinchRef.current.dist)));
  };

  const flow = useMemo(() => buildFlow(articles, ads, 3), [articles, ads]);

  useEffect(() => {
    const compute = () => {
      const avail = wrapRef.current?.clientWidth ?? 900;
      const single = window.innerWidth < 900;
      const maxH = Math.max(420, window.innerHeight - (document.fullscreenElement ? 140 : 260));
      let w = single ? Math.min(avail, 460) : Math.min(avail / 2, 480);
      let h = w * 1.414;
      if (h > maxH) {
        h = maxH;
        w = h / 1.414;
      }
      setPortrait(single);
      setSize({ w: Math.floor(w), h: Math.floor(h) });
    };
    compute();
    window.addEventListener("resize", compute);
    document.addEventListener("fullscreenchange", compute);
    return () => {
      window.removeEventListener("resize", compute);
      document.removeEventListener("fullscreenchange", compute);
    };
  }, []);

  useEffect(() => {
    const onChange = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") bookRef.current?.pageFlip()?.flipNext();
      if (e.key === "ArrowLeft") bookRef.current?.pageFlip()?.flipPrev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else wrapRef.current?.requestFullscreen?.();
  };

  const pages = [
    <Page key="cover">
      <MagazineCover edition={edition} articles={articles} />
    </Page>,
    <Page key="index">
      <IndexPage articles={articles} edition={edition} startPageOf={flow.startPageOf} />
    </Page>,
    ...flow.pages.map((p, i) => (
      <Page key={`p${i}`}>
        <div className="h-full w-full flex flex-col">
          {p.blocks.map((b, j) =>
            b.kind === "ad" ? (
              <AdBlock key={`ad${j}`} ad={b.ad} height={b.height} />
            ) : b.kind === "filler" ? (
              <FillerBlockView key={`f${j}`} block={b} />
            ) : (
              <ArticleBlock key={`a${j}`} block={b} solo={p.blocks.length === 1} />
            ),
          )}
        </div>
      </Page>
    )),
    <Page key="back">
      <BackPage />
    </Page>,
  ];

  const total = pages.length;

  return (
    <div
      ref={wrapRef}
      className="w-full flex flex-col items-center bg-paper data-[fs=true]:justify-center data-[fs=true]:py-6"
      data-fs={fullscreen}
    >
      <div
        onDoubleClick={() => setZoom((z) => (z > 1 ? 1 : 1.8))}
        onWheel={(e) => {
          if (!e.ctrlKey) return;
          setZoom((z) => clampZoom(z - e.deltaY * 0.002));
        }}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        className={`w-full ${zoom > 1 ? "overflow-auto cursor-zoom-out" : "overflow-hidden cursor-zoom-in"} flex justify-center`}
      >
        <div
          style={{
            width: portrait ? size.w : size.w * 2,
            transform: `scale(${zoom})`,
            transformOrigin: "top center",
            transition: "transform 220ms ease",
            marginBottom: zoom > 1 ? size.h * (zoom - 1) : 0,
          }}
          className="max-w-full"
        >
          <HTMLFlipBook
            key={`${size.w}x${size.h}-${portrait}`}
            ref={bookRef}
            width={size.w}
            height={size.h}
            size="fixed"
            minWidth={280}
            maxWidth={520}
            minHeight={400}
            maxHeight={1200}
            drawShadow
            maxShadowOpacity={0.5}
            showCover
            mobileScrollSupport
            useMouseEvents={zoom === 1}
            usePortrait={portrait}
            flippingTime={900}
            className="magazine-flipbook shadow-[0_40px_90px_-40px_rgba(13,29,69,0.55)]"
            style={{}}
            startPage={0}
            onFlip={(e: any) => setPage(e.data)}
          >
            {pages}
          </HTMLFlipBook>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => bookRef.current?.pageFlip()?.flipPrev()}
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-white text-ink hover:border-brand-deep hover:text-brand-deep transition"
          aria-label="Página anterior"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <span className="font-mono text-[0.65rem] uppercase tracking-[0.18em] text-muted-foreground tabular-nums">
          {Math.min(page + 1, total)} / {total}
        </span>
        <button
          type="button"
          onClick={() => bookRef.current?.pageFlip()?.flipNext()}
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-white text-ink hover:border-brand-deep hover:text-brand-deep transition"
          aria-label="Página siguiente"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
        <span className="mx-1 h-6 w-px bg-border" />
        <button
          type="button"
          onClick={() => setZoom((z) => clampZoom(z - 0.25))}
          disabled={zoom <= 1}
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-white text-ink hover:border-brand-deep hover:text-brand-deep transition disabled:opacity-40"
          aria-label="Alejar"
        >
          <ZoomOut className="h-4 w-4" />
        </button>
        <span className="w-10 text-center font-mono text-[0.6rem] uppercase tracking-[0.16em] text-muted-foreground tabular-nums">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() => setZoom((z) => clampZoom(z + 0.25))}
          disabled={zoom >= 2.5}
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-white text-ink hover:border-brand-deep hover:text-brand-deep transition disabled:opacity-40"
          aria-label="Acercar"
        >
          <ZoomIn className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={toggleFullscreen}
          className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-white text-ink hover:border-brand-deep hover:text-brand-deep transition"
          aria-label="Pantalla completa"
        >
          {fullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>
      </div>
      <p className="mt-3 text-center font-mono text-[0.55rem] uppercase tracking-[0.16em] text-muted-foreground">
        Desliza o usa ← → · doble clic o pellizca para acercar
      </p>
    </div>
  );
}
