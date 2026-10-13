import { fetchSource } from "../editorial/sources/transport.server";
import { publicHttpsUrl } from "../editorial/policy";
import { allowedTicketLink } from "./ticket-policy";
export async function checkTicketLink(
  url: string,
  sourceUrl: string,
  request: typeof fetch = fetch,
): Promise<"ok" | "invalid" | "unverified"> {
  if (!allowedTicketLink(url, sourceUrl)) return "unverified";
  try {
    const r = await fetchSource(
      url,
      {
        method: "GET",
        signal: AbortSignal.timeout(8000),
        headers: {
          Accept: "text/html",
          "User-Agent": "GlamourEstiloAgenda/1.0 (+https://glamouryestilo.com/contacto)",
        },
      },
      request,
    );
    await r.body?.cancel();
    return [404, 410].includes(r.status) ? "invalid" : r.ok ? "ok" : "unverified";
  } catch {
    return "unverified";
  }
}
