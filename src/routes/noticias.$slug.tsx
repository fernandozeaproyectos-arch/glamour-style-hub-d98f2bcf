import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { getArticlePage } from "@/lib/v2/public.functions";
import type { BodyBlock } from "@/lib/v2/types";
import { LdJson, abs, pageSeo, breadcrumbLd, siteUrl, SITE_NAME } from "@/lib/v2/seo";

export const Route = createFileRoute("/noticias/$slug")({
  loader: async ({ params }) => {
    const data = await getArticlePage({ data: params.slug });
    if (!data) throw notFound();
    return data;
  },
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [{ name: "robots", content: "noindex, follow" }] };
    const { article, categories } = loaderData;
    const category = categories.find((c) => c.id === article.category_id);
    const seo = pageSeo({
      title: `${article.title} — ${SITE_NAME}`,
      description: article.lead || article.title,
      path: `/noticias/${article.slug}`,
      image: article.image_url,
      type: "article",
    });
    if (article.published_at)
      seo.meta.push({ property: "article:published_time", content: article.published_at });
    if (article.updated_at)
      seo.meta.push({ property: "article:modified_time", content: article.updated_at });
    if (category) seo.meta.push({ property: "article:section", content: category.name });
    return seo;
  },
  component: ArticlePage,
  notFoundComponent: () => <main className="mx-auto max-w-3xl px-6 py-16"><h1 className="serif text-3xl">Artículo no encontrado</h1></main>,
  errorComponent: () => <main className="mx-auto max-w-3xl px-6 py-16"><h1 className="serif text-3xl">No se pudo cargar el artículo</h1></main>,
});

function renderBlock(block: BodyBlock, i: number): React.ReactNode {
  switch (block.type) {
    case "h2":
      return (
        <h2 key={i} className="serif text-[28px] font-semibold mt-10 mb-4 text-cream">
          {block.text}
        </h2>
      );
    case "p":
      return (
        <p key={i} className="text-[17px] leading-[1.8] text-cream/85 mb-5">
          {block.text}
        </p>
      );
    case "quote":
      return (
        <blockquote
          key={i}
          className="my-8 pl-6 border-l-2 border-gold text-gold-hi serif italic text-[24px] leading-[1.45]"
        >
          «{block.text}»
        </blockquote>
      );
    case "facts":
      return (
        <ul key={i} className="my-4 flex flex-col gap-3.5">
          {block.items.map((item, j) => (
            <li key={j} className="flex gap-3 text-[16px] leading-[1.7] text-cream/85">
              <span className="mt-2.5 flex-none w-1.5 h-1.5 rotate-45 bg-gold/80" />
              {item}
            </li>
          ))}
        </ul>
      );
    case "list":
      return (
        <ul key={i} className="list-disc pl-6 my-4 text-[16px] leading-[1.75] text-cream/85">
          {block.items.map((item, j) => (
            <li key={j}>{item}</li>
          ))}
        </ul>
      );
    default:
      return null;
  }
}

function ArticlePage() {
  const { article, categories, related } = Route.useLoaderData();
  const cat = categories.find((c) => c.id === article.category_id);
  const pub = article.published_at ? new Date(article.published_at) : null;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: article.title,
    description: (article.lead ?? "").trim().slice(0, 300),
    image: article.image_url ? [article.image_url] : undefined,
    datePublished: pub?.toISOString() ?? undefined,
    dateModified: article.updated_at ?? pub?.toISOString(),
    inLanguage: "es",
    isAccessibleForFree: true,
    author: { "@type": "Organization", name: SITE_NAME, url: siteUrl() },
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      logo: { "@type": "ImageObject", url: abs("/logo-glamour-estilo.png") },
    },
    mainEntityOfPage: { "@type": "WebPage", "@id": abs(`/noticias/${article.slug}`) },
    ...(cat ? { articleSection: cat.name } : {}),
    ...(article.source_url ? { isBasedOn: article.source_url } : {}),
  };
  const breadcrumbJson = breadcrumbLd([
    { name: "Portada", url: abs("/") },
    ...(cat ? [{ name: cat.name, url: abs(`/categorias/${cat.slug}`) }] : []),
    { name: article.title.slice(0, 110), url: abs(`/noticias/${article.slug}`) },
  ]);

  return (
    <main className="mx-auto w-[94%] max-w-[760px] pt-12 pb-20">
      <LdJson data={jsonLd} />
      <LdJson data={breadcrumbJson} />

      <nav className="text-[11px] tracking-[0.2em] uppercase text-faint mb-7">
        <Link to="/" className="hover:text-gold">
          Portada
        </Link>
        {cat && (
          <>
            {" "}
            <span className="mx-2 text-gold/50">◆</span>{" "}
            <Link to="/categorias/$slug" params={{ slug: cat.slug }} className="hover:text-gold">
              {cat.name}
            </Link>
          </>
        )}
      </nav>

      <span className="text-gold text-[11px] tracking-[0.24em] uppercase font-bold">
        ◆ {cat?.name}
      </span>
      <h1 className="serif font-semibold text-[clamp(30px,4.5vw,46px)] leading-[1.08] mt-3">
        {article.title}
      </h1>
      {article.lead && (
        <p className="text-muted text-[18px] leading-relaxed mt-5">{article.lead}</p>
      )}

      <div className="gold-line my-8" />

      {article.image_url && (
        <figure className="rounded-[16px] overflow-hidden border border-line mb-10 shine group aspect-[16/9] bg-[#161208]">
          <img
            fetchPriority="high"
            decoding="async"
            width={1200}
            height={675}
            src={article.image_url}
            alt={article.title}
            referrerPolicy="no-referrer"
            className="cover-img transition-transform duration-[1200ms] group-hover:!scale-[1.04]"
          />
        </figure>
      )}

      <div className="flex gap-4 text-[11px] tracking-[0.14em] uppercase text-faint mb-9 flex-wrap">
        <b className="text-gold-hi">Redacción Glamour &amp; Estilo</b>
        {pub && (
          <time dateTime={pub.toISOString()}>
            {pub.toLocaleString("es-CO", { dateStyle: "full", timeStyle: "short", timeZone: "UTC" }).replace(/\s+/g, " ")}
          </time>
        )}
      </div>

      <article className="article-body" data-reveal>
        {(() => {
          let blocks: BodyBlock[] = [];
          try {
            if (Array.isArray(article.body)) blocks = article.body as BodyBlock[];
            else if (typeof article.body === "string") blocks = JSON.parse(article.body);
          } catch {
            blocks = [];
          }
          return blocks.map(renderBlock);
        })()}
      </article>

      {/* Atribución de la fuente (veridicidad) */}
      <div className="mt-12 card p-6 text-[13px] text-muted leading-relaxed">
        <b className="text-gold text-[10px] tracking-[0.24em] uppercase block mb-2">Fuente</b>
        Este contenido fue redactado por el equipo editorial de Glamour &amp; Estilo a partir de
        información pública difundida por <b className="text-cream">{article.source_name}</b>
        {article.source_url && (
          <>
            {" "}
            —{" "}
            <a
              href={article.source_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-gold hover:text-gold-hi underline decoration-dotted"
            >
              nota original
            </a>
          </>
        )}
        .
      </div>

      {related.length > 0 && (
        <section className="mt-16">
          <h2 className="text-[13px] tracking-[0.28em] uppercase text-muted font-bold mb-5">
            Más de <i className="text-gold not-italic">{cat?.name}</i>
          </h2>
          <div className="flex flex-col gap-px bg-line border border-line rounded-[14px] overflow-hidden">
            {related.map((a) => (
              <Link
                key={a.id}
                to="/noticias/$slug"
                params={{ slug: a.slug }}
                className="bg-card p-6 hover:bg-card-2 transition"
              >
                <h3 className="serif text-[21px] font-semibold leading-[1.2]">{a.title}</h3>
                <time className="text-[10px] text-faint tracking-[0.18em] uppercase mt-2 block">
                  {a.published_at
                    ? new Date(a.published_at).toLocaleString("es-CO", {
                        dateStyle: "medium",
                        timeStyle: "short",
                        timeZone: "UTC",
                      }).replace(/\s+/g, " ")
                    : ""}
                </time>
              </Link>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
