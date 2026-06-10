import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { submitTalentApplication } from "@/lib/talent.functions";
import { TALENT_CATEGORIES, TALENT_AVAILABILITY } from "@/lib/talent-constants";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Upload, X, Loader2 } from "lucide-react";

const MAX_PHOTOS = 10;
const MAX_PDF_MB = 10;
const MAX_PHOTO_MB = 8;

type Category = (typeof TALENT_CATEGORIES)[number]["value"];

const schema = z.object({
  full_name: z.string().trim().min(2, "Indica tu nombre completo").max(120),
  city: z.string().trim().min(2, "Ciudad requerida").max(80),
  state: z.string().trim().min(2, "Estado requerido").max(80),
  email: z.string().trim().email("Correo inválido"),
  phone: z.string().trim().max(40).optional(),
  instagram: z.string().trim().min(1, "Instagram requerido").max(120),
  facebook: z.string().trim().max(200).optional(),
  tiktok: z.string().trim().max(120).optional(),
  youtube: z.string().trim().max(200).optional(),
  website: z.string().trim().max(200).optional(),
  experience: z.string().trim().max(3000).optional(),
  languages: z.string().trim().max(300).optional(),
});

function sanitizeFilename(name: string) {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80);
}

async function uploadToBucket(bucket: string, file: File): Promise<string> {
  const path = `${crypto.randomUUID()}-${sanitizeFilename(file.name)}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (error) throw new Error(`Error al subir ${file.name}: ${error.message}`);
  return `${bucket}/${path}`;
}

export function TalentForm() {
  const navigate = useNavigate();
  const submit = useServerFn(submitTalentApplication);

  const [category, setCategory] = useState<Category | "">("");
  const [availability, setAvailability] = useState<string[]>([]);
  const [book, setBook] = useState<File | null>(null);
  const [cv, setCv] = useState<File | null>(null);
  const [photos, setPhotos] = useState<File[]>([]);
  const [consent, setConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function toggleAvailability(value: string) {
    setAvailability((cur) =>
      cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value]
    );
  }

  function onPhotos(files: FileList | null) {
    if (!files) return;
    const arr = Array.from(files);
    const next = [...photos, ...arr].slice(0, MAX_PHOTOS);
    setPhotos(next);
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrors({});
    const fd = new FormData(e.currentTarget);
    const raw = Object.fromEntries(fd.entries());

    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        if (issue.path[0]) errs[String(issue.path[0])] = issue.message;
      }
      setErrors(errs);
      toast.error("Revisa los campos marcados");
      return;
    }
    if (!category) {
      setErrors((e) => ({ ...e, category: "Selecciona una categoría" }));
      toast.error("Selecciona una categoría");
      return;
    }
    if (!consent) {
      toast.error("Debes aceptar el Aviso de Privacidad");
      return;
    }
    if (raw.honeypot && String(raw.honeypot).length > 0) return;

    // file size checks
    if (book && book.size > MAX_PDF_MB * 1024 * 1024) {
      return toast.error(`El book debe pesar menos de ${MAX_PDF_MB} MB`);
    }
    if (cv && cv.size > MAX_PDF_MB * 1024 * 1024) {
      return toast.error(`El CV debe pesar menos de ${MAX_PDF_MB} MB`);
    }
    for (const p of photos) {
      if (p.size > MAX_PHOTO_MB * 1024 * 1024) {
        return toast.error(`${p.name} supera ${MAX_PHOTO_MB} MB`);
      }
    }

    setLoading(true);
    try {
      const [book_url, cv_url, ...photo_urls] = await Promise.all([
        book ? uploadToBucket("talent-books", book) : Promise.resolve(""),
        cv ? uploadToBucket("talent-cvs", cv) : Promise.resolve(""),
        ...photos.map((p) => uploadToBucket("talent-photos", p)),
      ]);

      await submit({
        data: {
          ...parsed.data,
          category,
          availability,
          book_url,
          cv_url,
          photo_urls,
          consent_accepted: true,
        },
      });
      navigate({ to: "/talento/gracias" });
    } catch (err) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : "Error al enviar");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-10 bg-card border border-border p-6 sm:p-10 shadow-[var(--shadow-soft)]">
      {/* Honeypot */}
      <input type="text" name="honeypot" className="hidden" tabIndex={-1} autoComplete="off" />

      <FieldGroup title="Datos personales">
        <Field label="Nombre completo *" name="full_name" error={errors.full_name} />
        <div className="grid grid-cols-2 gap-4">
          <Field label="Ciudad *" name="city" error={errors.city} />
          <Field label="Estado *" name="state" error={errors.state} />
        </div>
        <Field label="Correo electrónico *" name="email" type="email" error={errors.email} />
        <Field label="Teléfono de contacto" name="phone" type="tel" />
      </FieldGroup>

      <FieldGroup title="Redes sociales">
        <Field label="Instagram *" name="instagram" placeholder="@usuario" error={errors.instagram} />
        <Field label="Facebook" name="facebook" />
        <Field label="TikTok" name="tiktok" placeholder="@usuario" />
        <Field label="YouTube" name="youtube" />
        <Field label="Sitio web" name="website" />
      </FieldGroup>

      <FieldGroup title="Perfil profesional">
        <div>
          <Label className="text-xs uppercase tracking-widest text-foreground/70">Categoría principal *</Label>
          <Select value={category} onValueChange={(v) => setCategory(v as Category)}>
            <SelectTrigger className="mt-2 rounded-none h-12">
              <SelectValue placeholder="Selecciona una categoría" />
            </SelectTrigger>
            <SelectContent>
              {TALENT_CATEGORIES.map((c) => (
                <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.category && <p className="mt-1 text-xs text-destructive">{errors.category}</p>}
        </div>
        <div>
          <Label htmlFor="experience" className="text-xs uppercase tracking-widest text-foreground/70">Experiencia profesional</Label>
          <Textarea id="experience" name="experience" rows={5} className="mt-2 rounded-none" placeholder="Cuéntanos brevemente tu trayectoria, marcas, eventos, certámenes, etc." />
        </div>
        <Field label="Idiomas" name="languages" placeholder="Español, Inglés, Francés…" />
      </FieldGroup>

      <FieldGroup title="Disponibilidad para proyectos">
        <div className="grid sm:grid-cols-2 gap-3">
          {TALENT_AVAILABILITY.map((opt) => (
            <label key={opt} className="flex items-center gap-3 text-sm font-serif-editorial">
              <Checkbox
                checked={availability.includes(opt)}
                onCheckedChange={() => toggleAvailability(opt)}
                className="rounded-none data-[state=checked]:bg-gold data-[state=checked]:border-gold"
              />
              {opt}
            </label>
          ))}
        </div>
      </FieldGroup>

      <FieldGroup title="Archivos">
        <FileField
          label="Book profesional (PDF)"
          accept="application/pdf"
          file={book}
          onChange={setBook}
          onClear={() => setBook(null)}
        />
        <FileField
          label="Currículum Vitae (PDF)"
          accept="application/pdf"
          file={cv}
          onChange={setCv}
          onClear={() => setCv(null)}
        />
        <div>
          <Label className="text-xs uppercase tracking-widest text-foreground/70">
            Fotografías profesionales (hasta {MAX_PHOTOS})
          </Label>
          <div className="mt-2 border border-dashed border-border p-4">
            <label className="cursor-pointer flex items-center gap-3 text-sm text-muted-foreground hover:text-gold-deep">
              <Upload size={16} />
              <span>Seleccionar imágenes (JPG, PNG, WEBP)</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="hidden"
                onChange={(e) => onPhotos(e.target.files)}
              />
            </label>
            {photos.length > 0 && (
              <ul className="mt-3 space-y-1 text-xs">
                {photos.map((p, i) => (
                  <li key={i} className="flex items-center justify-between border-b border-border py-1">
                    <span className="truncate">{p.name}</span>
                    <button
                      type="button"
                      onClick={() => setPhotos((cur) => cur.filter((_, idx) => idx !== i))}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <X size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </FieldGroup>

      <div className="bg-secondary border-l-2 border-gold p-5 text-sm font-serif-editorial leading-relaxed">
        La información proporcionada será utilizada exclusivamente para fines de evaluación profesional, vinculación con oportunidades laborales y proyectos desarrollados por Glamour & Estilo. No compartimos información personal sensible con terceros sin autorización expresa.
      </div>

      <label className="flex items-start gap-3 text-sm">
        <Checkbox
          checked={consent}
          onCheckedChange={(v) => setConsent(Boolean(v))}
          className="mt-1 rounded-none data-[state=checked]:bg-gold data-[state=checked]:border-gold"
        />
        <span className="font-serif-editorial leading-relaxed">
          Acepto el Aviso de Privacidad y autorizo a Glamour & Estilo a considerar mi perfil para futuras oportunidades profesionales.
        </span>
      </label>

      <Button
        type="submit"
        disabled={loading}
        className="w-full h-14 rounded-none bg-ink text-primary-foreground hover:bg-gold hover:text-ink uppercase tracking-[0.22em] text-xs font-semibold"
      >
        {loading ? (
          <span className="inline-flex items-center gap-2"><Loader2 size={16} className="animate-spin" /> Enviando…</span>
        ) : "Enviar Mi Perfil Profesional"}
      </Button>
    </form>
  );
}

function FieldGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-4">
      <legend className="font-display text-xl text-gold mb-2">{title}</legend>
      {children}
    </fieldset>
  );
}

function Field({
  label, name, type = "text", placeholder, error,
}: { label: string; name: string; type?: string; placeholder?: string; error?: string }) {
  return (
    <div>
      <Label htmlFor={name} className="text-xs uppercase tracking-widest text-foreground/70">{label}</Label>
      <Input id={name} name={name} type={type} placeholder={placeholder} className="mt-2 rounded-none h-12" />
      {error && <p className="mt-1 text-xs text-destructive">{error}</p>}
    </div>
  );
}

function FileField({
  label, accept, file, onChange, onClear,
}: {
  label: string;
  accept: string;
  file: File | null;
  onChange: (f: File | null) => void;
  onClear: () => void;
}) {
  return (
    <div>
      <Label className="text-xs uppercase tracking-widest text-foreground/70">{label}</Label>
      <div className="mt-2 border border-dashed border-border p-4 flex items-center justify-between gap-3">
        {file ? (
          <>
            <span className="text-sm truncate">{file.name}</span>
            <button type="button" onClick={onClear} className="text-muted-foreground hover:text-destructive">
              <X size={16} />
            </button>
          </>
        ) : (
          <label className="cursor-pointer flex items-center gap-3 text-sm text-muted-foreground hover:text-gold-deep w-full">
            <Upload size={16} />
            <span>Seleccionar archivo</span>
            <input
              type="file"
              accept={accept}
              className="hidden"
              onChange={(e) => onChange(e.target.files?.[0] ?? null)}
            />
          </label>
        )}
      </div>
    </div>
  );
}
