import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/mediakit")({
  beforeLoad: () => { throw redirect({ to: "/media-kit", statusCode: 301 }); },
  head: () => ({ meta: [
    { title: "Media Kit histórico · Glamour & Estilo" },
    { name: "description", content: "El Media Kit de Glamour & Estilo se encuentra en /media-kit." },
    { property: "og:title", content: "Media Kit histórico · Glamour & Estilo" },
    { property: "og:description", content: "Audiencia, tarifas y alianzas editoriales de Glamour & Estilo." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
});
