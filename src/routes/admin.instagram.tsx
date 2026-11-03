import { createFileRoute } from "@tanstack/react-router";
import { getInstagramStatus, saveInstagramSettings } from "@/lib/v2/instagram/admin.functions";
import AdminForm from "@/components/v2/AdminForm";
export const Route = createFileRoute("/admin/instagram")({
  validateSearch: (search: Record<string, unknown>) => ({
    e: typeof search.e === "string" ? search.e : undefined,
    connected: search.connected === "1" ? "1" : undefined,
  }),
  loader: () => getInstagramStatus(),
  component: InstagramPage,
});
const messages: Record<string, string> = {
  config: "Guarda primero el ID y el secreto de la app de Instagram.",
  state: "La autorización caducó. Vuelve a conectar la cuenta.",
  denied: "No se completó la autorización en Instagram.",
  account:
    "La cuenta autorizada no es @glamouryestilo.official. Repite el acceso con la cuenta correcta.",
  connection:
    "Instagram no pudo completar la conexión. Revisa los permisos de publicación y la URL de retorno de la app.",
};
function InstagramPage() {
  const data = Route.useLoaderData(),
    { e, connected } = Route.useSearch();
  const input =
    "w-full rounded-lg border border-line bg-black/30 px-3 py-2.5 text-sm outline-none focus:border-gold";
  return (
    <main className="mx-auto w-[93%] max-w-[1100px] py-10">
      <h1 className="serif text-4xl">Instagram</h1>
      <p className="mt-3 text-muted">
        @{data.expected} · Una noticia cada dos horas · Post 4:5 y Story 9:16.
      </p>
      {e && (
        <p role="alert" className="mt-5 text-red-400">
          {messages[e] || "No se pudo completar la conexión."}
        </p>
      )}
      {connected && (
        <p role="status" className="mt-5 text-gold">
          Cuenta autorizada. Comprueba abajo que la tarea esté activa para publicar automáticamente.
        </p>
      )}
      {!data.installed && (
        <p className="mt-5 text-gold">
          Falta instalar las tablas y la programación de Instagram. La conexión por sí sola no
          publica.
        </p>
      )}
      <section className="card mt-7 p-6">
        <h2 className="serif text-2xl">Conexión y publicación automática</h2>
        <p className="my-3 text-sm text-muted">
          {data.connected
            ? `Conectada: @${data.username}`
            : "Cuenta pendiente de autorización en Instagram."}{" "}
          {data.expires
            ? `Autorización válida hasta ${new Date(data.expires).toLocaleDateString("es-CO", { timeZone: "America/Bogota" })}.`
            : ""}
        </p>
        <p className="my-3 text-sm text-muted">
          La cuenta debe ser profesional; para publicar Stories mediante la API se requiere cuenta
          de empresa.
        </p>
        {!data.appConfigured && (
          <div className="my-5 rounded-lg border border-line p-4 text-sm text-muted">
            <h3 className="font-semibold text-cream">Primera conexión</h3>
            <ol className="mt-3 list-decimal space-y-2 pl-5">
              <li>
                Abre{" "}
                <a
                  href="https://developers.facebook.com/apps/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-gold underline"
                >
                  Meta para desarrolladores
                </a>{" "}
                y configura una app con Instagram API e inicio de sesión de Instagram.
              </li>
              <li>Registra en la app la URL de retorno que aparece debajo de este formulario.</li>
              <li>
                Guarda aquí el ID y el secreto de esa app. No se muestran después de guardarlos.
              </li>
              <li>Después pulsa «Conectar Instagram» y autoriza @{data.expected}.</li>
            </ol>
          </div>
        )}
        <AdminForm action={saveInstagramSettings} className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="text-sm">
            ID de la app de Instagram
            <input
              className={input + " mt-2"}
              name="app_id"
              inputMode="numeric"
              autoComplete="off"
              placeholder={
                data.appConfigured
                  ? "Configurado; dejar vacío para conservar"
                  : "ID de la app en Meta"
              }
            />
          </label>
          <label className="text-sm">
            Secreto de la app
            <input
              className={input + " mt-2"}
              type="password"
              name="app_secret"
              autoComplete="new-password"
              placeholder={
                data.appConfigured
                  ? "Guardado; dejar vacío para conservar"
                  : "Se guarda solo en el servidor"
              }
            />
          </label>
          <label className="flex items-center gap-3 text-sm">
            <input type="checkbox" name="enabled" defaultChecked={data.enabled} />
            Publicación automática cada dos horas
          </label>
          <label className="flex items-center gap-3 text-sm">
            <input type="checkbox" name="stories" defaultChecked={data.stories} />
            Publicar también en Stories
          </label>
          <button className="rounded-full bg-gold px-5 py-3 font-bold text-ink sm:col-span-2">
            Guardar configuración
          </button>
        </AdminForm>
        {data.appConfigured && (
          <a
            href="/api/public/instagram/connect"
            className="mt-5 inline-block rounded-full border border-line-gold px-5 py-3 text-gold"
          >
            {data.connected ? "Volver a autorizar Instagram" : "Conectar Instagram"}
          </a>
        )}
        <p className="mt-5 break-all text-xs text-muted">
          URL de retorno para configurar en Meta:
          https://glamouryestilo.com/api/public/instagram/callback
        </p>
      </section>
      <section className="card mt-6 p-6">
        <h2 className="serif text-2xl">Estado real</h2>
        <p className="mt-3 text-sm text-muted">
          Cada edición prepara el post y la historia antes de enviarlos juntos. Instagram confirma
          cada entrega por separado; si una queda pendiente, se conserva la publicación ya
          confirmada para evitar duplicados.
        </p>
        <p className="mt-3 text-sm">
          {data.schedule?.active ? "Tarea activa" : "Tarea sin confirmar"} ·{" "}
          {data.schedule?.schedule || "Sin programación confirmada"}
        </p>
        {data.control?.last_started_at && (
          <p className="mt-2 text-sm text-muted">
            Última ejecución:{" "}
            {new Date(data.control.last_started_at).toLocaleString("es-CO", {
              timeZone: "America/Bogota",
            })}
          </p>
        )}
        {data.control?.last_error && <p className="mt-3 text-red-400">{data.control.last_error}</p>}
      </section>
      <section className="mt-8">
        <h2 className="serif text-2xl">Entregas recientes</h2>
        {!data.jobs.length && (
          <p className="mt-4 text-muted">Todavía no hay entregas registradas.</p>
        )}
        <div className="mt-4 grid gap-4">
          {data.jobs.map((job) => (
            <article key={job.id} className="card p-5">
              <h3 className="serif text-2xl">{job.article_snapshot.title}</h3>
              <p className="mt-2 text-sm text-muted">
                Estado: {job.status} · Post: {job.feed_state.published ? "publicado" : "pendiente"}{" "}
                · Story: {job.story_state.published ? "publicada" : "pendiente"}
              </p>
              {job.feed_state.permalink && (
                <a
                  href={job.feed_state.permalink}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-block text-gold underline"
                >
                  Ver publicación real
                </a>
              )}
              {job.last_error && <p className="mt-3 text-sm text-red-400">{job.last_error}</p>}
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
