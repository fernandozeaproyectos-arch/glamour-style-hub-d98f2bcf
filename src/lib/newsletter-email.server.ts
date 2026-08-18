/**
 * Transporte de correo del boletín.
 *
 * Mientras no haya un dominio remitente verificado para el sitio, el envío
 * queda deshabilitado de forma explícita (no se simula ni se falsifica).
 * En cuanto exista el remitente, basta con definir RESEND_API_KEY y
 * NEWSLETTER_FROM para que los correos salgan sin tocar el resto del código.
 */
export type DeliveryResult =
  | { sent: true }
  | { sent: false; reason: "no_transport" | "provider_error"; detail?: string };

export function newsletterTransportReady() {
  return Boolean(process.env["RESEND_API_KEY"] && process.env["NEWSLETTER_FROM"]);
}

export async function deliverEmail(input: {
  to: string[];
  subject: string;
  html: string;
}): Promise<DeliveryResult> {
  const apiKey = process.env["RESEND_API_KEY"];
  const from = process.env["NEWSLETTER_FROM"];
  if (!apiKey || !from) return { sent: false, reason: "no_transport" };

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ from, to: input.to, subject: input.subject, html: input.html }),
  });

  if (!response.ok) {
    const detail = await response.text();
    console.error(`Newsletter delivery failed [${response.status}]: ${detail}`);
    return { sent: false, reason: "provider_error", detail: `${response.status}: ${detail}` };
  }
  return { sent: true };
}
