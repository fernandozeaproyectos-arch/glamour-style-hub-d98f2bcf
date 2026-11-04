import { createFileRoute } from "@tanstack/react-router";
import { listApplications, setApplicationStatus } from "@/lib/v2/talent/admin.functions";
import AdminForm from "@/components/v2/AdminForm";
export const Route = createFileRoute("/admin/modelos")({
  loader: () => listApplications(),
  component: Applications,
});
function Applications() {
  const applications = Route.useLoaderData();
  return (
    <main className="mx-auto w-[93%] max-w-5xl py-10">
      <h1 className="serif text-4xl">Solicitudes de modelos</h1>
      <p className="mt-4 text-muted">
        Portafolios privados · últimas 100 solicitudes. Los enlaces de los archivos caducan en una
        hora; recarga para renovarlos.
      </p>
      {!applications.length && <p className="mt-8">Todavía no hay solicitudes.</p>}
      <div className="mt-8 grid gap-6">
        {applications.map((row) => (
          <article key={row.id} className="card p-6">
            <h2 className="serif text-3xl">{row.name}</h2>
            {row.birth_date && (
              <p className="mt-2 text-sm">
                Nacimiento: {row.birth_date.split("-").reverse().join("/")}
                {row.age !== null ? ` · ${row.age} años` : ""}
              </p>
            )}
            <p className="mt-2">
              {row.country || "País no indicado"} · {row.city} · {row.height_cm} cm · Talla{" "}
              {row.size}
            </p>
            {row.specialties?.length ? (
              <p className="mt-3 text-sm">
                <strong>Especialidades: </strong>
                {row.specialties.join(", ")}
                {row.specialty_other ? ` — ${row.specialty_other}` : ""}
              </p>
            ) : (
              <p className="mt-3 text-sm text-muted">Especialidades no indicadas</p>
            )}
            {row.whatsapp && (
              <p className="mt-3">
                <a
                  className="text-gold underline"
                  href={`https://wa.me/${row.whatsapp.replace(/\D/g, "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  WhatsApp: {row.whatsapp}
                </a>
              </p>
            )}
            <a href={`mailto:${row.email}`} className="text-gold underline">
              {row.email}
            </a>
            {row.instagram && (
              <p className="mt-2">
                <a
                  className="text-gold underline"
                  href={`https://www.instagram.com/${encodeURIComponent(row.instagram)}/`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  @{row.instagram}
                </a>
              </p>
            )}
            <p className="mt-2 text-xs text-muted">
              {new Date(row.created_at).toLocaleString("es-CO", { timeZone: "America/Bogota" })}
            </p>
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {row.photos.map((url, i) => (
                <a key={i} href={url} target="_blank" rel="noopener noreferrer">
                  <img
                    src={url}
                    alt={`Foto ${i + 1} del portafolio de ${row.name}`}
                    loading="lazy"
                    className="h-52 w-full rounded-lg object-contain bg-black"
                  />
                </a>
              ))}
            </div>
            {row.video && (
              <video controls preload="none" src={row.video} className="mt-4 max-h-96 w-full" />
            )}
            <AdminForm action={setApplicationStatus} className="mt-5 flex flex-wrap gap-3">
              <input name="id" type="hidden" value={row.id} />
              <label>
                Estado{" "}
                <select
                  name="status"
                  defaultValue={row.status}
                  className="rounded-lg border border-line bg-ink p-2"
                >
                  <option value="pending">Pendiente</option>
                  <option value="contacted">Contactada</option>
                  <option value="archived">Archivada</option>
                </select>
              </label>
              <button className="rounded-full border border-line-gold px-5 py-2 text-gold">
                Guardar estado
              </button>
            </AdminForm>
          </article>
        ))}
      </div>
    </main>
  );
}
