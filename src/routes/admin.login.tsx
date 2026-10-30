import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { SITE_NAME } from '@/lib/v2/seo';

export const Route = createFileRoute('/admin/login')({
  validateSearch: (search: Record<string, unknown>) =>
    typeof search.e === 'string' && search.e !== '' ? { e: search.e } : {},
  head: () => ({
    meta: [
      { title: `Admin — ${SITE_NAME}` },
      { name: 'robots', content: 'noindex, nofollow' },
    ],
  }),
  component: AdminLoginPage,
});

function AdminLoginPage() {
  // Lectura directa del parámetro en cliente (el SSR no lo necesita).
  const [e, setE] = useState('');
  useEffect(() => {
    setE(new URLSearchParams(window.location.search).get('e') ?? '');
  }, []);
  return (
    <main className="min-h-[70svh] grid place-items-center px-4">
      <form action="/api/public/admin-login" method="post" className="card p-10 w-full max-w-sm text-center">
        <div className="inline-block mb-6">
          <img src="/logo-glamour-estilo.png" alt="Glamour & Estilo" className="h-14 w-auto mx-auto" />
        </div>
        <h1 className="serif text-[26px] font-semibold mb-2">Panel de administración</h1>
        <p className="text-muted text-[13px] mb-8">Gestión de noticias, eventos y fuentes RSS.</p>

        <input
          type="password"
          name="password"
          placeholder="Contraseña de administrador"
          required
          className="w-full bg-transparent border border-line-gold rounded-xl px-4 py-3 text-[14px] outline-none focus:border-gold transition mb-4 placeholder:text-faint"
        />
        <button
          type="submit"
          className="w-full bg-[linear-gradient(100deg,#f6e9b6,#ecc95f_40%,#c79a2a_70%,#efdc9e)] text-[#151004] font-extrabold text-[12px] uppercase tracking-[0.12em] py-3.5 rounded-xl hover:brightness-110 transition"
        >
          Entrar
        </button>

        {e === '1' && (
          <p className="text-red-400 text-[12px] mt-4">Contraseña incorrecta. Intenta de nuevo.</p>
        )}
      </form>
    </main>
  );
}
