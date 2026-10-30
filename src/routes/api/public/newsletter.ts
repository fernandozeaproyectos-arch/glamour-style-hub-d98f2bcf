import { createFileRoute } from '@tanstack/react-router';
import { dbWrite } from '@/lib/v2/db.server';

/** Alta al boletín desde el formulario de la portada. */
export const Route = createFileRoute('/api/public/newsletter')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const url = new URL(request.url);
        const form = await request.formData();
        const email = String(form.get('email') ?? '').trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          return new Response(null, { status: 303, headers: { Location: `${url.origin}/` } });
        }
        try {
          const db = await dbWrite();
          await db.from('newsletter_subscribers').upsert({
            email,
            status: 'pending',
            source: 'web-v2',
          }, { onConflict: 'email', ignoreDuplicates: true });
        } catch { /* el boletín nunca rompe la portada */ }
        return new Response(null, { status: 303, headers: { Location: `${url.origin}/` } });
      },
    },
  },
});
