import { createFileRoute } from "@tanstack/react-router";
import { handleAdminLogin } from "@/lib/v2/admin-login.server";

/** Login del admin: valida ADMIN_PASSWORD y crea la cookie firmada. */
export const Route = createFileRoute("/api/public/admin-login")({
  server: {
    handlers: {
      POST: ({ request }) => handleAdminLogin(request),
    },
  },
});
