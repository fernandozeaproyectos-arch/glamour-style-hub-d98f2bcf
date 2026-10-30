import { createFileRoute } from '@tanstack/react-router';
import { ADMIN_COOKIE } from '@/lib/v2/auth.server';

/** Cierra sesión del admin (borra la cookie). */
export const Route = createFileRoute('/api/public/admin-logout')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const url = new URL(request.url);
        return new Response(null, {
          status: 303,
          headers: {
            Location: `${url.origin}/admin/login`,
            'Set-Cookie': `${ADMIN_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`,
          },
        });
      },
    },
  },
});
