import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/media-kit")({
  beforeLoad: () => { throw redirect({ to: "/mediakit", statusCode: 301 }); },
  head: () => ({ meta: [
    { title: "Media Kit histórico · Glamour & Estilo" },
    { name: "description", content: "El Media Kit de Glamour & Estilo se encuentra en /mediakit." },
    { property: "og:title", content: "Media Kit histórico · Glamour & Estilo" },
    { property: "og:description", content: "Audiencia, tarifas y alianzas editoriales de Glamour & Estilo." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
});
