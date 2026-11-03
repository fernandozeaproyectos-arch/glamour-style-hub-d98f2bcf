import { ADMIN_COOKIE, adminCookieValue, checkAdminPassword } from "./auth.server";

/** JSON for the interactive form; redirects remain available without JavaScript. */
export async function handleAdminLogin(request: Request): Promise<Response> {
  const json = request.headers.get("accept")?.includes("application/json");
  const headers = new Headers({ "Cache-Control": "no-store", Vary: "Accept" });
  const failure = (code: string, status: number, message: string) => {
    if (json) return Response.json({ ok: false, error: message }, { status, headers });
    return new Response(null, {
      status: 303,
      headers: { ...Object.fromEntries(headers), Location: `/admin/login?e=${code}` },
    });
  };
  if (!process.env.ADMIN_PASSWORD) {
    return failure(
      "config",
      503,
      "El acceso de administrador no está configurado en el servidor. Falta ADMIN_PASSWORD.",
    );
  }
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return failure("form", 400, "No se pudo leer el formulario. Vuelve a intentarlo.");
  }
  const password = form.get("password");
  if (typeof password !== "string" || !checkAdminPassword(password)) {
    return failure("1", 401, "Contraseña incorrecta. Intenta de nuevo.");
  }
  try {
    const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
    headers.set(
      "Set-Cookie",
      `${ADMIN_COOKIE}=${await adminCookieValue()}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${60 * 60 * 12}${secure}`,
    );
    if (json) return Response.json({ ok: true }, { headers });
    headers.set("Location", "/admin?session=check");
    return new Response(null, { status: 303, headers });
  } catch {
    return failure("session", 500, "No se pudo crear la sesión. Vuelve a intentarlo.");
  }
}
