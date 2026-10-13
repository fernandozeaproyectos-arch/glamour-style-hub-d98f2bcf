import { publicHttpsUrl } from "../editorial/policy";
const SELLERS = new Set([
  "www.ticketmaster.com",
  "www.ticketmaster.com.mx",
  "www.ticketmaster.cl",
  "www.ticketmaster.com.br",
  "www.ticketmaster.com.ar",
  "www.ticketmaster.co",
  "www.ticketek.com.ar",
  "www.puntoticket.com",
  "www.tuboleta.com",
  "www.teleticket.com.pe",
  "teleticket.com.pe",
  "www.superboletos.com",
  "web.superboletos.com",
  "arema.mx",
  "www.arema.mx",
  "www.eticket.mx",
  "www.eticket.co",
  "www.ticketone.it",
]);
export function allowedTicketLink(url: string, sourceUrl: string) {
  if (!publicHttpsUrl(url) || !publicHttpsUrl(sourceUrl)) return false;
  const u = new URL(url);
  return u.pathname !== "/" && (SELLERS.has(u.hostname) || u.origin === new URL(sourceUrl).origin);
}
