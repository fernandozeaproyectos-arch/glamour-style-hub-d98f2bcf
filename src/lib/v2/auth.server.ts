/* ============================================================
   Sesión del admin 2.0 — cookie firmada con HMAC (Web Crypto,
   compatible con el runtime de servidor). Reemplaza la cookie
   insegura `ge_admin=1` de la versión Next.js.
   ============================================================ */
import { getRequestHeader } from "@tanstack/react-start/server";

export const ADMIN_COOKIE = "ge_admin";

function secret(): string {
  const s = process.env.ADMIN_PASSWORD;
  if (!s) throw new Error("Falta el secreto ADMIN_PASSWORD");
  return s;
}

async function hmac(value: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Valor firmado que se guarda en la cookie tras el login. */
export async function adminCookieValue(): Promise<string> {
  return `v1.${await hmac("ge-admin-session")}`;
}

/** Comprueba la contraseña del formulario de acceso. */
export function checkAdminPassword(input: string): boolean {
  return input.length > 0 && input === secret();
}

/** Verifica la cookie de la petición actual. */
export async function isAdminRequest(): Promise<boolean> {
  return verifyAdminCookie(getRequestHeader("cookie") ?? "");
}

/** Old cookies from another path must not shadow a valid signed session. */
export async function verifyAdminCookie(cookie: string): Promise<boolean> {
  const values = cookie.split(";").flatMap((part) => {
    const separator = part.indexOf("=");
    return separator >= 0 && part.slice(0, separator).trim() === ADMIN_COOKIE
      ? [part.slice(separator + 1).trim()]
      : [];
  });
  if (!values.length || !process.env.ADMIN_PASSWORD) return false;
  const expected = await adminCookieValue();
  return values.some((value) => value === expected);
}

/** Lanza error si la petición no es del admin (para server functions). */
export async function requireAdmin(): Promise<void> {
  if (!(await isAdminRequest())) {
    throw new Error("No autorizado: inicia sesión en /admin/login");
  }
}
