import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { deliverEmail, newsletterTransportReady } from "@/lib/newsletter-email.server";

const SITE = "https://glamouryestilo.com";

/**
 * Boletín semanal: solo reúne cobertura ya publicada (sin redacción de IA)
 * y la envía a los suscriptores confirmados. Cada campaña se registra para
 * poder auditar qué salió y a cuántas personas.
 */
export async function runWeeklyNewsletter() {
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

  const { data: articles } = await supabaseAdmin
    .from("articles")
    .select("slug, title, excerpt, cover_image_url, published_at")
    .eq("is_published", true)
    .gte("published_at", since)
    .order("published_at", { ascending: false })
    .limit(8);

  if (!articles?.length) {
    return { ok: false as const, reason: "no_articles" as const, recipients: 0 };
  }

  const { data: subscribers } = await supabaseAdmin
    .from("newsletter_subscribers")
    .select("email, unsubscribe_token")
    .eq("status", "confirmed");

  const recipients = subscribers ?? [];
  const subject = `Glamour & Estilo · ${articles[0].title}`;
  const html = buildDigestHtml(articles);

  const { data: campaign } = await supabaseAdmin
    .from("newsletter_campaigns")
    .insert({
      subject,
      html,
      article_slugs: articles.map((a) => a.slug),
      recipients: recipients.length,
    })
    .select("id")
    .single();

  if (!newsletterTransportReady()) {
    return {
      ok: false as const,
      reason: "no_transport" as const,
      recipients: recipients.length,
      campaignId: campaign?.id ?? null,
    };
  }

  let sent = 0;
  let lastError: string | undefined;
  for (const subscriber of recipients) {
    const footer = `<p style="color:#888;font-size:12px">Recibes este correo porque te suscribiste en glamouryestilo.com · <a href="${SITE}/newsletter/baja?token=${subscriber.unsubscribe_token}">Darme de baja</a></p>`;
    const result = await deliverEmail({
      to: [subscriber.email],
      subject,
      html: `${html}${footer}`,
    });
    if (result.sent) sent += 1;
    else if (!result.sent && "detail" in result) lastError = result.detail;
  }

  if (campaign?.id) {
    await supabaseAdmin
      .from("newsletter_campaigns")
      .update({
        status: sent > 0 ? "sent" : "failed",
        sent_at: new Date().toISOString(),
        recipients: sent,
        error: lastError ?? null,
      })
      .eq("id", campaign.id);
  }

  return { ok: sent > 0, reason: "sent" as const, recipients: sent, campaignId: campaign?.id ?? null };
}

function buildDigestHtml(
  articles: { slug: string; title: string; excerpt: string | null; cover_image_url: string | null }[],
) {
  const items = articles
    .map(
      (a) => `<tr><td style="padding:16px 0;border-bottom:1px solid #eee">
${a.cover_image_url ? `<img src="${a.cover_image_url}" alt="" width="560" style="max-width:100%;display:block;margin-bottom:10px"/>` : ""}
<a href="${SITE}/articulo/${a.slug}" style="font-family:Georgia,serif;font-size:20px;color:#111;text-decoration:none">${escapeHtml(a.title)}</a>
${a.excerpt ? `<p style="font-family:Arial,sans-serif;font-size:14px;color:#555;margin:8px 0 0">${escapeHtml(a.excerpt)}</p>` : ""}
</td></tr>`,
    )
    .join("");

  return `<div style="max-width:600px;margin:0 auto">
<h1 style="font-family:Georgia,serif;font-size:26px;letter-spacing:1px;color:#111">GLAMOUR &amp; ESTILO</h1>
<p style="font-family:Arial,sans-serif;font-size:13px;color:#777;text-transform:uppercase;letter-spacing:2px">La semana en moda, certámenes y celebridades</p>
<table width="100%" cellpadding="0" cellspacing="0">${items}</table>
</div>`;
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
