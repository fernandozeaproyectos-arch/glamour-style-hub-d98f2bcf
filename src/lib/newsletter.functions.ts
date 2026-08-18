import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const SITE = "https://glamouryestilo.com";

const emailSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(160),
  source: z.string().trim().max(60).optional(),
});

/**
 * Alta al boletín. Si hay remitente configurado se envía la confirmación
 * (doble opt-in); si todavía no lo hay, el registro queda confirmado con
 * su enlace de baja para no perder la suscripción.
 */
export const subscribeToNewsletter = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => emailSchema.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { deliverEmail, newsletterTransportReady } = await import(
      "@/lib/newsletter-email.server"
    );

    const { data: existing } = await supabaseAdmin
      .from("newsletter_subscribers")
      .select("id, status, confirm_token")
      .eq("email", data.email)
      .maybeSingle();

    let row = existing;
    if (!row) {
      const { data: inserted, error } = await supabaseAdmin
        .from("newsletter_subscribers")
        .insert({ email: data.email, source: data.source ?? "web" })
        .select("id, status, confirm_token")
        .single();
      if (error) {
        console.error("newsletter subscribe insert failed", error);
        return { ok: false as const, message: "No pudimos registrar tu correo. Inténtalo de nuevo." };
      }
      row = inserted;
    } else if (row.status === "unsubscribed") {
      await supabaseAdmin
        .from("newsletter_subscribers")
        .update({ status: "pending", unsubscribed_at: null })
        .eq("id", row.id);
      row = { ...row, status: "pending" };
    }

    if (row.status === "confirmed") {
      return { ok: true as const, message: "Ya estabas suscrita. ¡Gracias!" };
    }

    if (newsletterTransportReady()) {
      const link = `${SITE}/newsletter/confirmar?token=${row.confirm_token}`;
      const result = await deliverEmail({
        to: [data.email],
        subject: "Confirma tu suscripción · Glamour & Estilo",
        html: `<p>Gracias por suscribirte a Glamour & Estilo.</p>
<p><a href="${link}">Confirma tu suscripción aquí</a></p>
<p style="color:#666;font-size:12px">Si no fuiste tú, ignora este mensaje.</p>`,
      });
      if (result.sent) {
        return {
          ok: true as const,
          message: "Te enviamos un correo para confirmar tu suscripción.",
        };
      }
    }

    await supabaseAdmin
      .from("newsletter_subscribers")
      .update({ status: "confirmed", confirmed_at: new Date().toISOString() })
      .eq("id", row.id);
    return { ok: true as const, message: "¡Listo! Recibirás nuestra próxima edición." };
  });

export const confirmNewsletterSubscription = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string }) => z.object({ token: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin
      .from("newsletter_subscribers")
      .select("id, status")
      .eq("confirm_token", data.token)
      .maybeSingle();
    if (!row) return { ok: false as const };
    if (row.status !== "confirmed") {
      await supabaseAdmin
        .from("newsletter_subscribers")
        .update({ status: "confirmed", confirmed_at: new Date().toISOString() })
        .eq("id", row.id);
    }
    return { ok: true as const };
  });

export const unsubscribeFromNewsletter = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string }) => z.object({ token: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin
      .from("newsletter_subscribers")
      .select("id")
      .eq("unsubscribe_token", data.token)
      .maybeSingle();
    if (!row) return { ok: false as const };
    await supabaseAdmin
      .from("newsletter_subscribers")
      .update({ status: "unsubscribed", unsubscribed_at: new Date().toISOString() })
      .eq("id", row.id);
    return { ok: true as const };
  });

/** Panel admin: lista de suscriptores y campañas registradas. */
export const getNewsletterOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { assertAdmin } = await import("@/lib/news-utils");
    await assertAdmin(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const [{ data: subscribers }, { data: campaigns }] = await Promise.all([
      supabaseAdmin
        .from("newsletter_subscribers")
        .select("id, email, status, source, created_at, confirmed_at")
        .order("created_at", { ascending: false })
        .limit(300),
      supabaseAdmin
        .from("newsletter_campaigns")
        .select("id, subject, recipients, status, error, created_at, sent_at")
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

    const { newsletterTransportReady } = await import("@/lib/newsletter-email.server");
    return {
      subscribers: subscribers ?? [],
      campaigns: campaigns ?? [],
      transportReady: newsletterTransportReady(),
    };
  });

/** Panel admin: dispara el boletín semanal con la cobertura publicada. */
export const sendWeeklyNewsletter = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { assertAdmin } = await import("@/lib/news-utils");
    await assertAdmin(context);
    const { runWeeklyNewsletter } = await import("@/lib/newsletter-digest.server");
    return runWeeklyNewsletter();
  });
