import { createFileRoute, notFound, redirect } from "@tanstack/react-router";
import { getArticlePage } from "@/lib/v2/public.functions";

export const Route = createFileRoute("/articulo/$slug")({
  loader: async ({ params }) => {
    const data = await getArticlePage({ data: params.slug });
    if (!data) throw notFound();
    throw redirect({ to: "/noticias/$slug", params: { slug: data.article.slug }, statusCode: 301 });
  },
  head: () => ({ meta: [
    { title: "Artículo histórico — Glamour & Estilo" },
    { name: "description", content: "Enlace histórico de noticias de Glamour & Estilo." },
    { property: "og:title", content: "Artículo histórico — Glamour & Estilo" },
    { property: "og:description", content: "Enlace histórico de noticias de Glamour & Estilo." },
    { property: "og:type", content: "article" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, follow" },
  ] }),
  notFoundComponent: () => <main className="mx-auto max-w-3xl px-6 py-16"><h1 className="serif text-3xl">Artículo no encontrado</h1></main>,
  errorComponent: () => <main className="mx-auto max-w-3xl px-6 py-16"><h1 className="serif text-3xl">No se pudo cargar el artículo</h1></main>,
});