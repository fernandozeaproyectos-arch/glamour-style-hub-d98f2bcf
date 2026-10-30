import { createFileRoute } from '@tanstack/react-router';
import { checkAdminPassword, adminCookieValue, ADMIN_COOKIE } from '@/lib/v2/auth.server';

/** Login del admin: valida ADMIN_PASSWORD y crea la cookie firmada. */
export const Route = createFileRoute('/api/public/admin-login')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const form = await request.formData();
        const password = String(form.get('password') ?? '');
        const url = new URL(request.url);

        if (!process.env.ADMIN_PASSWORD) {
          return Response.json({ ok: false, error: 'ADMIN_PASSWORD no configurado' }, { status: 500 });
        }
        if (!checkAdminPassword(password)) {
          return new Response(null, { status: 303, headers: { Location: `${url.origin}/admin/login?e=1` } });
        }
        const cookie = `${ADMIN_COOKIE}=${await adminCookieValue()}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${60 * 60 * 12}`;
        return new Response(null, {
          status: 303,
          headers: { Location: `${url.origin}/admin`, 'Set-Cookie': cookie },
        });
      },
    },
  },
});
