import { createFileRoute } from "@tanstack/react-router";
import {
  MIN_ARTICLES_PER_EDITION,
  currentEditionPublishDate,
  defaultEditionTitle,
  editionSlug,
  formatPublishDate,
  getEditionDateRange,
} from "@/lib/magazine";

type LogInput = {
  status: "success" | "error" | "skipped";
  message: string;
  editionId?: string | null;
  editionSlug?: string | null;
  details?: Record<string, unknown>;
};

export const Route = createFileRoute("/api/public/hooks/publish-edition")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const auth = request.headers.get("authorization") ?? "";
        const key = process.env.SUPABASE_PUBLISHABLE_KEY ?? "";
        if (!key || auth !== `Bearer ${key}`) {
          return new Response("Unauthorized", { status: 401 });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const publishDate = currentEditionPublishDate();
        const slug = editionSlug(publishDate);
        const range = getEditionDateRange(publishDate);

        const log = async (input: LogInput) => {
          await supabaseAdmin.from("magazine_job_runs").insert({
            job_name: "auto-publish-edition",
            status: input.status,
            edition_id: input.editionId ?? null,
            edition_slug: input.editionSlug ?? slug,
            message: input.message,
            details: { publish_date: publishDate, range, ...(input.details ?? {}) },
          });
        };

        const alertAdmins = async (message: string, details = "") => {
          try {
            const { data: roles } = await supabaseAdmin
              .from("user_roles")
              .select("user_id")
              .eq("role", "admin");
            const ids = new Set((roles ?? []).map((r) => r.user_id));
            if (ids.size === 0) return;
            const { data: list } = await supabaseAdmin.auth.admin.listUsers({
              page: 1,
              perPage: 200,
            });
            const emails = (list?.users ?? [])
              .filter((u) => ids.has(u.id) && !!u.email)
              .map((u) => u.email as string);
            const { enqueueTransactionalEmail } = await import("@/lib/email/enqueue.server");
            for (const email of emails) {
              await enqueueTransactionalEmail({
                templateName: "magazine-job-alert",
                recipient: email,
                data: {
                  status: "error",
                  message,
                  details,
                  publishDate: formatPublishDate(publishDate),
                },
              });
            }
          } catch (e) {
            console.error("magazine job alert failed", e);
          }
        };

        try {
          // ¿Ya existe la edición de este periodo?
          const { data: existing } = await supabaseAdmin
            .from("magazine_editions")
            .select("id,slug,status")
            .eq("slug", slug)
            .maybeSingle();

          if (existing?.status === "published") {
            await log({
              status: "skipped",
              message: "La edición de este periodo ya estaba publicada.",
              editionId: existing.id,
            });
            return Response.json({ ok: true, skipped: true, slug });
          }

          // Notas disponibles en el periodo.
          const { count, error: countError } = await supabaseAdmin
            .from("news_articles")
            .select("id", { count: "exact", head: true })
            .eq("status", "published")
            .gte("published_at", `${range.start}T00:00:00.000Z`)
            .lte("published_at", `${range.end}T23:59:59.999Z`);
          if (countError) throw new Error(countError.message);

          const articles = count ?? 0;
          if (articles < MIN_ARTICLES_PER_EDITION) {
            const msg = `Solo hay ${articles} notas en el periodo; se requieren al menos ${MIN_ARTICLES_PER_EDITION}. La edición no se publicó.`;
            await log({ status: "error", message: msg, details: { articles } });
            await alertAdmins(msg);
            return Response.json({ ok: false, reason: "insufficient_articles", articles }, { status: 200 });
          }

          let editionId = existing?.id ?? null;
          if (!editionId) {
            const { data: last } = await supabaseAdmin
              .from("magazine_editions")
              .select("edition_number")
              .order("edition_number", { ascending: false })
              .limit(1)
              .maybeSingle();
            const { data: created, error: insertError } = await supabaseAdmin
              .from("magazine_editions")
              .insert({
                edition_number: (last?.edition_number ?? 0) + 1,
                slug,
                title: defaultEditionTitle(publishDate),
                publish_date: publishDate,
                range_start: range.start,
                range_end: range.end,
                status: "published",
              })
              .select("id")
              .single();
            if (insertError) throw new Error(insertError.message);
            editionId = created.id;
          } else {
            const { error: updateError } = await supabaseAdmin
              .from("magazine_editions")
              .update({ status: "published" })
              .eq("id", editionId);
            if (updateError) throw new Error(updateError.message);
          }

          await log({
            status: "success",
            message: `Edición publicada automáticamente con ${articles} notas del periodo.`,
            editionId,
            details: { articles },
          });
          return Response.json({ ok: true, slug, editionId, articles });
        } catch (e: any) {
          const msg = e?.message ?? "Error desconocido en el job de la revista.";
          await log({ status: "error", message: msg });
          await alertAdmins("El job automático de la revista falló.", msg);
          return Response.json({ ok: false, error: msg }, { status: 500 });
        }
      },
    },
  },
});
