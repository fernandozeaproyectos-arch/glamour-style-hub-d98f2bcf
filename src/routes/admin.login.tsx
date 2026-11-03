import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { SITE_NAME } from "@/lib/v2/seo";

export const Route = createFileRoute("/admin/login")({
  validateSearch: (search: Record<string, unknown>) =>
    typeof search.e === "string" && search.e !== "" ? { e: search.e } : {},
  head: () => ({
    meta: [{ title: `Admin — ${SITE_NAME}` }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: AdminLoginPage,
});

const LOGIN_ERRORS: Record<string, string> = {
  "1": "Contraseña incorrecta. Intenta de nuevo.",
  config: "El acceso de administrador no está configurado en el servidor. Falta ADMIN_PASSWORD.",
  form: "No se pudo leer el formulario. Vuelve a intentarlo.",
  session:
    "El navegador no conservó la sesión. Abre el acceso en una ventana nueva e inténtalo allí.",
};

function AdminLoginPage() {
  const { e } = Route.useSearch();
  const [submitting, setSubmitting] = useState(false);
  const [embedded, setEmbedded] = useState(false);
  useEffect(() => {
    setEmbedded(window.self !== window.top);
    const reset = () => setSubmitting(false);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);
  const message = LOGIN_ERRORS[e || ""] || "";
  if (embedded)
    return (
      <main className="min-h-[70svh] grid place-items-center px-4">
        <section className="card p-8 w-full max-w-sm text-center">
          <h1 className="serif text-[26px] mb-4">Acceso de administración</h1>
          <p className="text-muted text-sm mb-6">
            Abre el panel en una ventana propia para que el navegador pueda guardar tu sesión.
          </p>
          <a
            href="https://glamouryestilo.com/admin/login"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block rounded-full bg-gold px-6 py-3 font-bold text-ink"
          >
            Abrir acceso seguro
          </a>
        </section>
      </main>
    );
  return (
    <main className="min-h-[70svh] grid place-items-center px-4">
      <form
        action="/api/public/admin-login"
        method="post"
        aria-busy={submitting}
        className="card p-8 sm:p-10 w-full max-w-sm text-center"
        onSubmit={() => setSubmitting(true)}
      >
        <div className="inline-block mb-6">
          <img
            src="/logo-glamour-estilo.png"
            alt="Glamour & Estilo"
            className="h-14 w-auto mx-auto"
          />
        </div>
        <h1 className="serif text-[26px] font-semibold mb-2">Panel de administración</h1>
        <p className="text-muted text-[13px] mb-8">Gestión de noticias, eventos y fuentes RSS.</p>

        <label htmlFor="admin-password" className="sr-only">
          Contraseña de administrador
        </label>
        <input
          id="admin-password"
          type="password"
          name="password"
          autoComplete="current-password"
          placeholder="Contraseña de administrador"
          required
          aria-describedby={message ? "admin-login-error" : undefined}
          className="w-full bg-transparent border border-line-gold rounded-xl px-4 py-3 text-[14px] outline-none focus:border-gold transition mb-4 placeholder:text-faint"
        />
        <button
          type="submit"
          disabled={submitting}
          className="w-full bg-[linear-gradient(100deg,#f6e9b6,#ecc95f_40%,#c79a2a_70%,#efdc9e)] text-[#151004] font-extrabold text-[12px] uppercase tracking-[0.12em] py-3.5 rounded-xl hover:brightness-110 transition disabled:opacity-60 disabled:cursor-wait"
        >
          {submitting ? "Entrando…" : "Entrar"}
        </button>

        {message && (
          <p id="admin-login-error" role="alert" className="text-red-400 text-[12px] mt-4">
            {message}
          </p>
        )}
        <a
          href="https://glamouryestilo.com/admin/login"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-5 inline-block text-gold text-xs underline"
        >
          Abrir acceso en una ventana nueva
        </a>
      </form>
    </main>
  );
}
