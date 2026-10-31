import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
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
  session: "No se pudo crear la sesión. Vuelve a intentarlo.",
};

function AdminLoginPage() {
  const { e } = Route.useSearch();
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const message = error || LOGIN_ERRORS[e || ""] || "";
  return (
    <main className="min-h-[70svh] grid place-items-center px-4">
      <form
        action="/api/public/admin-login"
        method="post"
        aria-busy={submitting}
        className="card p-8 sm:p-10 w-full max-w-sm text-center"
        onSubmit={async (event) => {
          event.preventDefault();
          if (submitting) return;
          const form = event.currentTarget;
          const password = String(new FormData(form).get("password") || "");
          setSubmitting(true);
          setError("");
          try {
            const response = await fetch(form.action, {
              method: "POST",
              credentials: "same-origin",
              headers: { Accept: "application/json" },
              body: new URLSearchParams({ password }),
              signal: AbortSignal.timeout(20000),
            });
            const result = (await response.json().catch(() => null)) as {
              ok?: boolean;
              error?: string;
            } | null;
            if (!response.ok || result?.ok !== true) {
              setError(
                result?.error || "El servidor no pudo iniciar la sesión. Vuelve a intentarlo.",
              );
              setSubmitting(false);
              return;
            }
            // Reload after receiving the cookie so route and session caches are rebuilt.
            window.location.assign("/admin");
          } catch (err) {
            setError(
              err instanceof DOMException &&
                (err.name === "TimeoutError" || err.name === "AbortError")
                ? "El servidor tardó demasiado en responder. Vuelve a intentarlo."
                : "No se pudo conectar con el servidor. Revisa tu conexión e intenta de nuevo.",
            );
            setSubmitting(false);
          }
        }}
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
      </form>
    </main>
  );
}
