import { EDITORIAL_POLICY_VERSION } from "@/lib/v2/ingest/editorial-priority";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { getAdminDashboard, runIngestNow } from "@/lib/v2/admin-data.functions";

export const Route = createFileRoute("/admin/")({
  loader: () => getAdminDashboard(),
  component: AdminDashboard,
});

function AdminDashboard() {
  const { total, today, feeds, lastRun, dailyLimit } = Route.useLoaderData();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const dailyTarget = 50; // Display target only; never pauses publishing.
  const pct = Math.min(100, Math.round((today / dailyTarget) * 100));

  return (
    <main className="mx-auto w-[93%] max-w-[1240px] py-12">
      <h1 className="serif text-[34px] font-semibold mb-2">Panel de control</h1>
      <p className="text-muted text-[14px] mb-10">
        Motor editorial sin IA · sin cupo diario · hasta 5 noticias cada 30 minutos.
      </p>

      <section className="mb-6 rounded-xl border border-line-gold p-4 text-sm">
        <p className="font-semibold text-gold">
          Selección: artistas y cantantes de CDMX y Guadalajara primero; México y Latinoamérica, La
          Casa de los Famosos, certámenes y actualidad internacional relevante.
        </p>
        <p className="mt-2 text-muted">
          Versión cargada: <code>{EDITORIAL_POLICY_VERSION}</code>. Este indicador comprueba el
          código del panel, no confirma por sí solo la última publicación del cron.
        </p>
      </section>
      {dailyLimit !== null && today >= dailyLimit && (
        <p className="mb-6 rounded-xl border border-line-gold p-4 text-amber-200 text-sm">
          Cupo diario agotado: {today} noticias publicadas frente al máximo de {dailyLimit}. La
          tarea puede seguir ejecutándose, pero no publicará más hasta el siguiente día en
          America/Bogota.
        </p>
      )}
      {lastRun && (
        <p className="text-muted text-sm mb-6">
          Última ejecución registrada:{" "}
          {new Date(lastRun.ran_at).toLocaleString("es-CO", { timeZone: "America/Bogota" })} ·{" "}
          {lastRun.generated} noticias nuevas.
        </p>
      )}

      <div className="grid sm:grid-cols-4 gap-4 mb-10">
        <div className="card p-6 text-center">
          <b className="block serif text-4xl gold-text">{total}</b>
          <span className="tiny-caps text-faint">noticias totales</span>
        </div>
        <div className="card p-6 text-center">
          <b className="block serif text-4xl gold-text">{today}</b>
          <span className="tiny-caps text-faint">publicadas hoy · sin cupo</span>
          <div className="h-1 rounded bg-line mt-3 overflow-hidden">
            <div
              className="h-full bg-[linear-gradient(100deg,#f6e9b6,#c79a2a)]"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
        <div className="card p-6 text-center">
          <b className="block serif text-4xl gold-text">{feeds}</b>
          <span className="tiny-caps text-faint">fuentes activas</span>
        </div>
        <div className="card p-6 text-center">
          <b className="block serif text-4xl gold-text">{lastRun ? lastRun.generated : "—"}</b>
          <span className="tiny-caps text-faint">última corrida</span>
        </div>
      </div>

      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            const r = await runIngestNow();
            toast.success(
              `Ingesta completa: ${r.generated} noticias nuevas de ${r.itemsSeen} ítems revisados.`,
            );
            await router.invalidate();
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Error en la ingesta");
          } finally {
            setBusy(false);
          }
        }}
        className="bg-[linear-gradient(100deg,#f6e9b6,#ecc95f_40%,#c79a2a_70%,#efdc9e)] text-[#151004] font-extrabold text-[12px] uppercase tracking-[0.1em] px-6 py-3.5 rounded-full hover:brightness-110 transition cursor-pointer disabled:opacity-50"
      >
        {busy ? "Ejecutando…" : "◆ Ejecutar ingesta ahora"}
      </button>

      <div className="flex flex-wrap gap-3 mt-6">
        <Link
          to="/admin/fuentes"
          className="border border-line-gold text-gold-hi text-[12px] tracking-[0.12em] uppercase px-5 py-3 rounded-full hover:bg-gold/10 transition"
        >
          Fuentes RSS
        </Link>
        <Link
          to="/admin/eventos"
          className="border border-line text-muted text-[12px] tracking-[0.12em] uppercase px-5 py-3 rounded-full hover:border-line-gold transition"
        >
          Agenda de eventos
        </Link>
        <Link
          to="/admin/noticias"
          search={{ estado: "published" }}
          className="border border-line text-muted text-[12px] tracking-[0.12em] uppercase px-5 py-3 rounded-full hover:border-line-gold transition"
        >
          Noticias
        </Link>
      </div>

      {lastRun && (
        <div className="card p-6 mt-10 text-[13px] text-muted">
          <b className="text-gold text-[10px] tracking-[0.24em] uppercase block mb-2">
            Última corrida del motor
          </b>
          <span>
            {new Date(lastRun.ran_at).toLocaleString("es-CO")} · items vistos {lastRun.items_seen} ·
            generadas {lastRun.generated} · duplicados descartados {lastRun.skipped_dupes} · viejos{" "}
            {lastRun.skipped_old}
          </span>
          {lastRun.errors && lastRun.errors.length > 0 && (
            <ul className="mt-3 text-red-400/80 text-[12px]">
              {lastRun.errors.slice(0, 5).map((err, i) => (
                <li key={i}>· {err}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </main>
  );
}
