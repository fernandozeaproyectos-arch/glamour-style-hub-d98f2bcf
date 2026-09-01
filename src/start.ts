import { createStart, createMiddleware } from "@tanstack/react-start";

import { renderErrorPage } from "./lib/error-page";
import { attachSupabaseAuth } from "@/integrations/supabase/auth-attacher";

const errorMiddleware = createMiddleware().server(async ({ next, request }) => {
  try {
    return await next();
  } catch (error) {
    if (error != null && typeof error === "object" && "statusCode" in error) {
      throw error;
    }
    console.error(error);
    // Las llamadas a server functions vienen del panel admin: devolver la
    // página HTML de error hacía que el cliente mostrara "Internal server
    // error" y se perdiera el motivo real (foto no descargable, JSON inválido…).
    const url = new URL(request.url);
    if (url.searchParams.has("_serverFnId") || url.pathname.includes("/_serverFn")) {
      const message = error instanceof Error ? error.message : "Error desconocido en el servidor.";
      return new Response(JSON.stringify({ error: { message } }), {
        status: 500,
        headers: { "content-type": "application/json; charset=utf-8" },
      });
    }
    return new Response(renderErrorPage(), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
});

export const startInstance = createStart(() => ({
  functionMiddleware: [attachSupabaseAuth],
  requestMiddleware: [errorMiddleware],
}));
