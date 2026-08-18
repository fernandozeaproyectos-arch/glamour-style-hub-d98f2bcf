import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getNewsletterOverview, sendWeeklyNewsletter } from "@/lib/newsletter.functions";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/admin/newsletter")({
  head: () => ({
    meta: [
      { title: "Boletín · Panel Glamour & Estilo" },
      { name: "description", content: "Suscriptores y envíos del boletín semanal." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminNewsletter,
});

function AdminNewsletter() {
  const overviewFn = useServerFn(getNewsletterOverview);
  const sendFn = useServerFn(sendWeeklyNewsletter);
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["admin-newsletter"],
    queryFn: () => overviewFn({}),
  });

  const send = useMutation({
    mutationFn: () => sendFn({}),
    onSuccess: (result) => {
      if (result.ok) toast.success(`Boletín enviado a ${result.recipients} suscriptores.`);
      else if (result.reason === "no_articles") toast.error("No hay notas publicadas en los últimos 7 días.");
      else if (result.reason === "no_transport")
        toast.error("Falta configurar el remitente de correo: la campaña quedó guardada sin enviar.");
      else toast.error("No se pudo enviar el boletín.");
      queryClient.invalidateQueries({ queryKey: ["admin-newsletter"] });
    },
    onError: () => toast.error("No se pudo enviar el boletín."),
  });

  const subscribers = (data?.subscribers ?? []).filter((s) =>
    s.email.toLowerCase().includes(filter.toLowerCase()),
  );
  const confirmed = (data?.subscribers ?? []).filter((s) => s.status === "confirmed").length;

  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="eyebrow">Panel</span>
          <h1 className="mt-2 font-display text-4xl">Boletín semanal</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {confirmed} suscriptores confirmados · {data?.subscribers.length ?? 0} registros
          </p>
        </div>
        <div className="flex gap-3">
          <Link to="/_authenticated/admin/noticias" className="eyebrow underline">Noticias</Link>
          <button
            onClick={() => send.mutate()}
            disabled={send.isPending}
            className="px-6 py-3 text-[11px] font-semibold uppercase tracking-[0.24em] text-ink disabled:opacity-50"
            style={{ background: "var(--gold)" }}
          >
            {send.isPending ? "Enviando…" : "Enviar boletín de la semana"}
          </button>
        </div>
      </div>

      {data && !data.transportReady && (
        <p className="mt-6 border border-border bg-secondary p-4 text-sm">
          El remitente de correo aún no está configurado. Las suscripciones se guardan y quedan
          confirmadas; el envío se activa cuando el dominio de correo esté verificado.
        </p>
      )}

      <input
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
        placeholder="Buscar correo…"
        className="mt-8 w-full max-w-sm border border-border bg-background px-4 py-3 text-sm"
      />

      <div className="mt-6 overflow-x-auto border border-border">
        <table className="w-full text-sm">
          <thead className="bg-secondary text-xs uppercase tracking-widest">
            <tr>
              <th className="px-4 py-3 text-left">Correo</th>
              <th className="px-4 py-3 text-left">Estado</th>
              <th className="px-4 py-3 text-left">Origen</th>
              <th className="px-4 py-3 text-left">Alta</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr><td className="px-4 py-6 text-muted-foreground" colSpan={4}>Cargando…</td></tr>
            )}
            {!isLoading && subscribers.length === 0 && (
              <tr><td className="px-4 py-6 text-muted-foreground" colSpan={4}>Sin suscriptores todavía.</td></tr>
            )}
            {subscribers.map((s) => (
              <tr key={s.id} className="border-t border-border">
                <td className="px-4 py-3">{s.email}</td>
                <td className="px-4 py-3">{s.status}</td>
                <td className="px-4 py-3 text-muted-foreground">{s.source ?? "—"}</td>
                <td className="px-4 py-3 text-muted-foreground">
                  {new Date(s.created_at).toLocaleDateString("es-ES")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {(data?.campaigns.length ?? 0) > 0 && (
        <>
          <h2 className="mt-14 font-display text-2xl">Envíos</h2>
          <div className="mt-4 border border-border divide-y divide-border">
            {data!.campaigns.map((c) => (
              <div key={c.id} className="px-4 py-3 text-sm flex flex-wrap justify-between gap-2">
                <span>{c.subject}</span>
                <span className="text-muted-foreground">
                  {c.status} · {c.recipients} destinatarios ·{" "}
                  {new Date(c.created_at).toLocaleDateString("es-ES")}
                </span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
