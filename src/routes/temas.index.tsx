import { createFileRoute, redirect } from "@tanstack/react-router";

// URL antigua: redirige permanentemente a /coberturas.
export const Route = createFileRoute("/temas/")({
  beforeLoad: () => {
    throw redirect({ to: "/coberturas", statusCode: 301 });
  },
});
