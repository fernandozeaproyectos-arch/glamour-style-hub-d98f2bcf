import { createFileRoute, redirect } from "@tanstack/react-router";

// URL antigua: redirige permanentemente a /coberturas/:slug.
export const Route = createFileRoute("/temas/$topic")({
  beforeLoad: ({ params }) => {
    throw redirect({ to: "/coberturas/$topic", params: { topic: params.topic }, statusCode: 301 });
  },
});
