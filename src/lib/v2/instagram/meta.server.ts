import type { MetaResult, MetaToken } from "./types";
export const GRAPH = "https://graph.instagram.com/v22.0";
export class MetaRejected extends Error {}
export async function meta(
  path: string,
  token: string,
  params?: Record<string, string>,
  transport: typeof fetch = fetch,
): Promise<MetaResult> {
  const url = new URL(GRAPH + "/" + path.replace(/^\//, ""));
  const r = await transport(url, {
    method: params ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      ...(params ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
    },
    body: params ? new URLSearchParams(params) : undefined,
    signal: AbortSignal.timeout(20000),
  });
  const data = await r.json().catch(() => null);
  if (!r.ok || !data || data.error)
    throw new MetaRejected(
      `Instagram rechazó la operación (HTTP ${r.status}, código ${data?.error?.code || "desconocido"}). Revisa la autorización y el estado de la cuenta.`,
    );
  return data;
}
export async function tokenRequest(url: string, body?: URLSearchParams): Promise<MetaToken> {
  const r = await fetch(url, {
    method: body ? "POST" : "GET",
    body,
    signal: AbortSignal.timeout(20000),
  }).catch(() => {
    throw new Error(
      "No se pudo renovar o autorizar el acceso de Instagram. Vuelve a conectar la cuenta.",
    );
  });
  const data = await r.json().catch(() => null);
  if (!r.ok || !data?.access_token)
    throw new Error(`Instagram no autorizó la conexión (HTTP ${r.status}).`);
  return data;
}
