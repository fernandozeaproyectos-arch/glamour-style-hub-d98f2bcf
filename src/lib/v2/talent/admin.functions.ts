import { ageOnDate } from "./birth-date";
import { createServerFn } from "@tanstack/react-start";
import { requireAdmin } from "../auth.server";
import { dbWrite } from "../db.server";
const bucket = "ge-model-applications";
interface Application {
  id: string;
  name: string;
  birth_date: string | null;
  whatsapp: string | null;
  city: string;
  country: string | null;
  instagram: string | null;
  specialties: string[] | null;
  specialty_other: string | null;
  email: string;
  height_cm: number;
  size: string;
  photos: string[];
  video: string | null;
  status: string;
  created_at: string;
}
export const listApplications = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdmin();
  const db = await dbWrite();
  const { data, error } = await db
    .from("ge_model_applications" as never)
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error)
    throw new Error(
      "No se pudieron leer las solicitudes. Comprueba la instalación del módulo de modelos.",
    );
  return Promise.all(
    ((data || []) as Application[]).map(async (row) => {
      const paths = [...row.photos, ...(row.video ? [row.video] : [])];
      const result = await db.storage.from(bucket).createSignedUrls(paths, 3600);
      if (result.error) throw new Error("No se pudieron abrir los archivos privados.");
      const urls = result.data.map((r) => {
        if (!r.signedUrl) throw new Error("No se pudo abrir un archivo privado.");
        return r.signedUrl;
      });
      return {
        ...row,
        age: row.birth_date ? ageOnDate(row.birth_date) : null,
        photos: urls.slice(0, row.photos.length),
        video: row.video ? urls.at(-1) : null,
      };
    }),
  );
});
export const setApplicationStatus = createServerFn({ method: "POST" })
  .inputValidator((form: FormData) => form)
  .handler(async ({ data }) => {
    await requireAdmin();
    const id = String(data.get("id") || ""),
      status = String(data.get("status") || "");
    if (!/^[a-f0-9-]{36}$/.test(id) || !["pending", "contacted", "archived"].includes(status))
      throw new Error("Solicitud no válida.");
    const db = await dbWrite();
    const { error } = await db
      .from("ge_model_applications" as never)
      .update({ status } as never)
      .eq("id", id);
    if (error) throw new Error("No se pudo actualizar la solicitud.");
    return { ok: true };
  });
