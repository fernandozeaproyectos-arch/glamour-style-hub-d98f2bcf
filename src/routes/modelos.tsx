import { PHONE_COUNTRIES } from "@/lib/v2/talent/phone-countries";
import { validateApplication } from "@/lib/v2/talent/validation";
import { uploadModelVideo } from "@/lib/v2/talent/video-upload";
import { bogotaDate } from "@/lib/v2/talent/birth-date";
import { MODEL_SPECIALTIES, OTHER_SPECIALTY } from "@/lib/v2/talent/specialties";
import { createFileRoute } from "@tanstack/react-router";
import { useState, useRef } from "react";
import { SITE_NAME, pageSeo } from "@/lib/v2/seo";
export const Route = createFileRoute("/modelos")({
  head: () =>
    pageSeo({
      title: `Agencia de modelos — ${SITE_NAME}`,
      description:
        "Postúlate a la agencia de Glamour & Estilo. Comparte tu perfil, fotografías y video de presentación.",
      path: "/modelos",
    }),
  component: ModelsPage,
});
function ModelsPage() {
  const [phoneCountry, setPhoneCountry] = useState("MX");
  const completedVideo = useRef<{ file: File; email: string; receipt: string } | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [otherSelected, setOtherSelected] = useState(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [sent, setSent] = useState(false);
  const field = "mt-2 w-full rounded-xl border border-line bg-black/30 px-4 py-3 text-cream";
  return (
    <main className="mx-auto w-[93%] max-w-3xl py-12 sm:py-20">
      <p className="tiny-caps text-gold">Glamour & Estilo · Talento</p>
      <h1 className="serif mt-4 text-4xl sm:text-6xl">Tu próxima oportunidad comienza aquí</h1>
      <p className="mt-5 text-muted leading-relaxed">
        Queremos conocerte. Comparte tu perfil y tu portafolio para postularte a nuestra agencia de
        modelos. Nuestro equipo revisará tu solicitud y podrá contactarte para conocer más sobre ti.
        El envío no garantiza representación ni contratación.
      </p>
      <p className="mt-3 text-sm text-muted">
        Tus datos y archivos se reciben de forma privada; no se publican en la web.
      </p>
      {sent ? (
        <section role="status" className="card mt-8 p-8">
          <h2 className="serif text-3xl text-gold">Recibimos tu solicitud</h2>
          <p className="mt-3">
            Gracias por compartir tu talento. Nuestro equipo revisará tu perfil y se pondrá en
            contacto contigo si hay una oportunidad compatible.
          </p>
        </section>
      ) : (
        <form
          className="card mt-9 grid gap-6 p-6 sm:p-9 sm:grid-cols-2"
          encType="multipart/form-data"
          onSubmit={async (e) => {
            e.preventDefault();
            if (busy) return;
            const form = new FormData(e.currentTarget);
            setBusy(true);
            setError("");
            try {
              const video = form.get("video");
              if (video instanceof File && video.size) {
                form.delete("video");
                validateApplication(form);
                const email = String(form.get("email") || "")
                  .trim()
                  .toLowerCase();
                const cached = completedVideo.current;
                const receipt =
                  cached && cached.file === video && cached.email === email
                    ? cached.receipt
                    : await uploadModelVideo(video, email, setUploadProgress);
                completedVideo.current = { file: video, email, receipt };
                form.set("video_receipt", receipt);
              }
              const r = await fetch("/api/public/modelos", { method: "POST", body: form });
              const result = await r.json();
              if (!r.ok) throw new Error(result.error || "No se pudo enviar.");
              setSent(true);
            } catch (err) {
              setError(err instanceof Error ? err.message : "No se pudo enviar.");
            } finally {
              setBusy(false);
            }
          }}
        >
          <label>
            Nombre completo
            <input className={field} name="name" autoComplete="name" maxLength={120} required />
          </label>
          <label>
            País
            <input
              className={field}
              name="country"
              autoComplete="country-name"
              maxLength={100}
              placeholder="Ej. México"
              required
            />
          </label>
          <label>
            Ciudad
            <input
              className={field}
              name="city"
              autoComplete="address-level2"
              maxLength={120}
              required
            />
          </label>
          <label>
            Estatura (cm)
            <input
              className={field}
              name="height"
              type="number"
              min={80}
              max={250}
              step="0.1"
              placeholder="Ej. 175"
              required
            />
          </label>
          <label>
            Talla
            <input className={field} name="size" maxLength={40} placeholder="Ej. M / 38" required />
          </label>
          <label>
            Instagram
            <input
              className={field}
              name="instagram"
              placeholder="@tuusuario"
              maxLength={31}
              autoCapitalize="none"
              autoCorrect="off"
              required
            />
          </label>
          <label className="sm:col-span-2">
            Fecha de nacimiento (opcional)
            <input
              className={field}
              name="birth_date"
              type="date"
              autoComplete="bday"
              min="1900-01-01"
              max={bogotaDate()}
            />
          </label>
          <fieldset className="sm:col-span-2">
            <legend>WhatsApp (obligatorio)</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm">
                <span className="sr-only">País del número de WhatsApp</span>
                <select
                  className={field}
                  name="whatsapp_country"
                  value={phoneCountry}
                  onChange={(e) => setPhoneCountry(e.target.value)}
                  required
                >
                  {PHONE_COUNTRIES.map(([code, name, prefix]) => (
                    <option key={code} value={code}>
                      {name}
                      {prefix ? ` (${prefix})` : ""}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm">
                <span className="sr-only">Número de WhatsApp sin código de país</span>
                <input
                  className={field}
                  name="whatsapp"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel-national"
                  placeholder="Número sin código de país"
                  maxLength={30}
                  required
                />
              </label>
            </div>
            {phoneCountry === "OTHER" && (
              <label className="mt-3 block text-sm">
                Código internacional
                <input
                  className={field}
                  name="whatsapp_custom_code"
                  placeholder="Ej. +41"
                  maxLength={4}
                  pattern="\+[1-9][0-9]{0,2}"
                  required
                />
              </label>
            )}
            <p className="mt-2 text-xs text-muted">
              Selecciona el país al que pertenece tu número. No repitas el código en el campo del
              teléfono.
            </p>
          </fieldset>
          <label className="sm:col-span-2">
            Correo de contacto
            <input
              className={field}
              name="email"
              type="email"
              autoComplete="email"
              maxLength={200}
              required
            />
          </label>
          <fieldset className="sm:col-span-2 rounded-xl border border-line p-4">
            <legend className="px-2 font-semibold text-gold">Especialidades</legend>
            <p className="mb-4 text-sm text-muted">
              Selección múltiple: puedes elegir varias opciones.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {MODEL_SPECIALTIES.map((specialty) => (
                <label key={specialty} className="flex items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    name="specialties"
                    value={specialty}
                    className="h-4 w-4 shrink-0 accent-[#d4af37]"
                    onChange={
                      specialty === OTHER_SPECIALTY
                        ? (e) => setOtherSelected(e.target.checked)
                        : undefined
                    }
                  />
                  {specialty}
                </label>
              ))}
            </div>
            {otherSelected && (
              <label className="mt-5 block text-sm">
                Especifica tu otra especialidad
                <input className={field} name="specialty_other" maxLength={200} required />
              </label>
            )}
          </fieldset>
          <label className="sm:col-span-2">
            Fotografías · mínimo 4, máximo 8
            <input
              className={field}
              name="photos"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              required
            />
            <span className="mt-2 block text-xs text-muted">
              JPG, PNG o WebP, hasta 8 MB cada una. Selecciona todas las fotos juntas. Puedes
              incluir rostro, perfil y cuerpo completo.
            </span>
          </label>
          <label className="sm:col-span-2">
            Video de presentación (opcional)
            <input
              className={field}
              name="video"
              type="file"
              accept="video/mp4,video/webm,video/quicktime,.mov"
            />
            <span className="mt-2 block text-xs text-muted">
              MP4, MOV o WebM, hasta 2 GB. Mantén esta página abierta hasta completar el envío.
            </span>
          </label>
          <label className="sm:col-span-2 flex items-start gap-3 text-sm text-muted">
            <input name="consent" type="checkbox" required className="mt-1" />
            Autorizo a Glamour & Estilo a revisar mis datos y archivos y contactarme sobre mi
            solicitud. Confirmo que tengo autorización para compartir este material. Puedo solicitar
            su eliminación respondiendo al equipo cuando me contacte.
          </label>
          {error && (
            <p role="alert" className="sm:col-span-2 text-red-400">
              {error}
            </p>
          )}
          <button
            disabled={busy}
            className="sm:col-span-2 rounded-full bg-gold px-6 py-4 font-bold text-ink disabled:opacity-60"
          >
            {busy
              ? uploadProgress !== null && uploadProgress < 100
                ? `Subiendo video: ${uploadProgress}%`
                : "Enviando portafolio…"
              : "Enviar mi solicitud"}
          </button>
        </form>
      )}
    </main>
  );
}
