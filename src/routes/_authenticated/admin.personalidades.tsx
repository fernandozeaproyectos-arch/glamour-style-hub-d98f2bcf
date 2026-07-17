import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { format } from "date-fns";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getIsAdmin } from "@/lib/talent.functions";
import {
  listPersonalitiesAdmin,
  getPersonalityAdmin,
  createPersonality,
  updatePersonality,
  deletePersonality,
  uploadPersonalityImage,
} from "@/lib/personalities-admin.functions";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { LogOut, Trash2, ExternalLink, Pencil, X, CalendarIcon, Upload } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/personalidades")({
  head: () => ({
    meta: [
      { title: "Personalidades · Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: AdminPersonalidades,
});

function AdminPersonalidades() {
  const navigate = useNavigate();
  const checkAdmin = useServerFn(getIsAdmin);
  const list = useServerFn(listPersonalitiesAdmin);
  const fetchOne = useServerFn(getPersonalityAdmin);
  const create = useServerFn(createPersonality);
  const update = useServerFn(updatePersonality);
  const del = useServerFn(deletePersonality);
  const upload = useServerFn(uploadPersonalityImage);

  const adminQ = useQuery({ queryKey: ["is-admin"], queryFn: () => checkAdmin() });
  const listQ = useQuery({
    queryKey: ["admin-personalities"],
    queryFn: () => list(),
    enabled: adminQ.data?.isAdmin === true,
  });

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [origin, setOrigin] = useState("");
  const [age, setAge] = useState<string>("");
  const [quote, setQuote] = useState("");
  const [shortBio, setShortBio] = useState("");
  const [instagram, setInstagram] = useState("");
  const [coverUrl, setCoverUrl] = useState("");
  const [gallery, setGallery] = useState<string[]>([]);
  const [bioText, setBioText] = useState("");
  const [isPublished, setIsPublished] = useState(true);
  const [sortOrder, setSortOrder] = useState<string>("0");
  const [publishedAt, setPublishedAt] = useState<Date>(new Date());
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  function resetForm() {
    setEditingId(null);
    setName(""); setSlug(""); setTitle(""); setSubtitle(""); setOrigin("");
    setAge(""); setQuote(""); setShortBio(""); setInstagram("");
    setCoverUrl(""); setGallery([]); setBioText("");
    setIsPublished(true); setSortOrder("0");
    setPublishedAt(new Date());
  }

  async function onEdit(id: string) {
    try {
      const p = await fetchOne({ data: { id } });
      setEditingId(p.id);
      setName(p.name ?? ""); setSlug(p.slug ?? "");
      setTitle(p.title ?? ""); setSubtitle(p.subtitle ?? "");
      setOrigin(p.origin ?? ""); setAge(p.age ? String(p.age) : "");
      setQuote(p.quote ?? ""); setShortBio(p.short_bio ?? "");
      setInstagram(p.instagram_handle ?? "");
      setCoverUrl(p.cover_image_url ?? "");
      setGallery(Array.isArray(p.gallery_image_urls) ? (p.gallery_image_urls as string[]) : []);
      const bp = Array.isArray(p.bio_paragraphs) ? (p.bio_paragraphs as string[]) : [];
      setBioText(bp.join("\n\n"));
      setIsPublished(!!p.is_published);
      setSortOrder(String(p.sort_order ?? 0));
      setPublishedAt(p.published_at ? new Date(p.published_at) : new Date());
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al cargar");
    }
  }

  async function uploadFile(file: File): Promise<string> {
    if (!/^image\/(jpeg|png|webp|avif|gif)$/i.test(file.type)) {
      throw new Error("Formato no soportado. Usa JPG, PNG, WebP, AVIF o GIF.");
    }
    if (file.size > 8 * 1024 * 1024) throw new Error("Imagen mayor a 8 MB.");
    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);
    let bin = ""; const CHUNK = 0x8000;
    for (let i = 0; i < bytes.length; i += CHUNK) {
      bin += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + CHUNK)));
    }
    const res = await upload({ data: { filename: file.name, contentType: file.type, base64: btoa(bin) } });
    return res.url;
  }

  async function onCoverFile(file: File | null) {
    if (!file) return;
    setUploading(true);
    try { setCoverUrl(await uploadFile(file)); toast.success("Portada cargada"); }
    catch (err) { toast.error(err instanceof Error ? err.message : "Error"); }
    finally { setUploading(false); }
  }

  async function onGalleryFiles(files: FileList | null) {
    if (!files || !files.length) return;
    setUploading(true);
    try {
      const urls: string[] = [];
      for (const f of Array.from(files)) urls.push(await uploadFile(f));
      setGallery((prev) => [...prev, ...urls]);
      toast.success(`${urls.length} foto(s) añadida(s)`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error");
    } finally { setUploading(false); }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    const fail = (m: string) => { setFormError(m); toast.error(m); };
    if (uploading) return fail("Espera a que terminen las cargas.");
    if (name.trim().length < 2) return fail("Nombre muy corto.");
    if (!coverUrl) return fail("Debes cargar una foto de portada.");

    const bioParas = bioText.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);

    const payload = {
      name: name.trim(),
      slug: slug.trim() || undefined,
      title: title.trim() || null,
      subtitle: subtitle.trim() || null,
      origin: origin.trim() || null,
      age: age.trim() ? Number(age) : null,
      quote: quote.trim() || null,
      short_bio: shortBio.trim() || null,
      instagram_handle: instagram.trim().replace(/^@/, "") || null,
      cover_image_url: coverUrl,
      gallery_image_urls: gallery,
      bio_paragraphs: bioParas,
      is_published: isPublished,
      sort_order: Number(sortOrder) || 0,
      published_at: publishedAt.toISOString(),
    };

    setSaving(true);
    try {
      if (editingId) {
        await update({ data: { id: editingId, ...payload } });
        toast.success("Actualizada");
      } else {
        const res = await create({ data: payload });
        toast.success("Personalidad creada");
        if (isPublished) window.open(`/personalidades/${res.slug}`, "_blank");
      }
      resetForm();
      listQ.refetch();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Error al guardar";
      setFormError(message); toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  async function onSignOut() {
    await supabase.auth.signOut();
    navigate({ to: "/auth" });
  }

  if (adminQ.isLoading) {
    return <div className="min-h-screen grid place-items-center bg-background">Cargando…</div>;
  }
  if (!adminQ.data?.isAdmin) {
    return (
      <div className="min-h-screen grid place-items-center bg-background px-4">
        <div className="max-w-md text-center">
          <h1 className="font-display text-2xl text-gold">Acceso restringido</h1>
          <Button onClick={onSignOut} className="mt-6" variant="outline">Cerrar sesión</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div>
            <span className="eyebrow">Panel</span>
            <h1 className="font-display text-2xl text-gold">
              {editingId ? "Editar personalidad" : "Nueva personalidad"}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/admin/noticias" className="text-xs uppercase tracking-widest text-muted-foreground hover:text-foreground">Noticias</Link>
            <Link to="/admin/talento" className="text-xs uppercase tracking-widest text-muted-foreground hover:text-foreground">Talento</Link>
            <Button onClick={onSignOut} variant="ghost" size="sm">
              <LogOut className="w-4 h-4 mr-2" /> Salir
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-10 grid lg:grid-cols-[1fr_380px] gap-10">
        <form onSubmit={onSubmit} noValidate className="space-y-5 bg-card border border-border p-6">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Nombre *</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
            </div>
            <div>
              <Label>Slug (opcional)</Label>
              <Input value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))} placeholder="auto si vacío" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Título / rol</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Miss Venezuela 2025" />
            </div>
            <div>
              <Label>Origen</Label>
              <Input value={origin} onChange={(e) => setOrigin(e.target.value)} placeholder="Caracas, Venezuela" />
            </div>
          </div>

          <div>
            <Label>Subtítulo</Label>
            <Input value={subtitle} onChange={(e) => setSubtitle(e.target.value)} maxLength={240} />
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <Label>Edad</Label>
              <Input type="number" min={1} max={120} value={age} onChange={(e) => setAge(e.target.value)} />
            </div>
            <div>
              <Label>Instagram</Label>
              <Input value={instagram} onChange={(e) => setInstagram(e.target.value)} placeholder="@usuario" />
            </div>
            <div>
              <Label>Fecha de publicación *</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    className={cn("w-full justify-start text-left font-normal", !publishedAt && "text-muted-foreground")}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {publishedAt ? format(publishedAt, "PPP") : "Seleccionar"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={publishedAt}
                    onSelect={(d) => d && setPublishedAt(d)}
                    initialFocus
                    className={cn("p-3 pointer-events-auto")}
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>

          <div>
            <Label>Cita destacada</Label>
            <Textarea rows={2} maxLength={500} value={quote} onChange={(e) => setQuote(e.target.value)} />
          </div>

          <div>
            <Label>Bio corta (tarjeta)</Label>
            <Textarea rows={3} maxLength={800} value={shortBio} onChange={(e) => setShortBio(e.target.value)} />
          </div>

          <div>
            <Label>Biografía larga (separa párrafos con líneas en blanco)</Label>
            <Textarea rows={8} value={bioText} onChange={(e) => setBioText(e.target.value)} placeholder={`Primer párrafo…\n\nSegundo párrafo…`} />
          </div>

          <div className="space-y-2">
            <Label>Foto de portada *</Label>
            <Input type="file" accept="image/*" disabled={uploading} onChange={(e) => onCoverFile(e.target.files?.[0] ?? null)} />
            {coverUrl && (
              <img src={coverUrl} alt="" className="w-full h-56 object-cover border border-border" />
            )}
          </div>

          <div className="space-y-2">
            <Label>Galería (varias fotos)</Label>
            <Input type="file" accept="image/*" multiple disabled={uploading} onChange={(e) => onGalleryFiles(e.target.files)} />
            {gallery.length > 0 && (
              <div className="grid grid-cols-4 gap-2">
                {gallery.map((u, i) => (
                  <div key={u + i} className="relative group">
                    <img src={u} alt="" className="w-full h-24 object-cover border border-border" />
                    <button
                      type="button"
                      onClick={() => setGallery((g) => g.filter((_, idx) => idx !== i))}
                      className="absolute top-1 right-1 bg-black/70 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition"
                      aria-label="Quitar"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            {uploading && <p className="text-xs text-muted-foreground"><Upload className="w-3 h-3 inline mr-1" />Subiendo…</p>}
          </div>

          <div className="grid grid-cols-2 gap-4 items-center">
            <div>
              <Label>Orden</Label>
              <Input type="number" min={0} value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />
            </div>
            <div className="flex items-center gap-3 pt-6">
              <Switch id="pub" checked={isPublished} onCheckedChange={setIsPublished} />
              <Label htmlFor="pub">Publicar</Label>
            </div>
          </div>

          {formError && (
            <div className="border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
              {formError}
            </div>
          )}

          <div className="flex gap-2">
            <Button type="submit" disabled={saving || uploading} className="flex-1 bg-ink text-primary-foreground hover:bg-gold hover:text-ink uppercase tracking-widest text-xs h-12 rounded-none">
              {saving ? "Guardando…" : editingId ? "Actualizar" : "Crear personalidad"}
            </Button>
            {editingId && (
              <Button type="button" variant="outline" onClick={resetForm} className="h-12 rounded-none uppercase tracking-widest text-xs">
                <X className="w-4 h-4 mr-2" /> Cancelar
              </Button>
            )}
          </div>
        </form>

        <aside className="space-y-4">
          <h2 className="font-display text-xl text-gold">Personalidades</h2>
          {listQ.isLoading && <p className="text-sm text-muted-foreground">Cargando…</p>}
          <ul className="space-y-3">
            {(listQ.data?.items ?? []).map((it) => (
              <li key={it.id} className="border border-border bg-card p-3">
                <div className="flex items-start gap-3">
                  {it.cover_image_url && (
                    <img src={it.cover_image_url} alt="" className="w-16 h-16 object-cover flex-shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium line-clamp-2">{it.name}</p>
                    {it.title && <p className="text-xs text-muted-foreground line-clamp-1">{it.title}</p>}
                    <div className="flex items-center gap-2 mt-1">
                      {it.is_published ? (
                        <Badge className="text-[10px] bg-green-700">Publicada</Badge>
                      ) : (
                        <Badge variant="secondary" className="text-[10px]">Borrador</Badge>
                      )}
                      <Badge variant="outline" className="text-[10px]">#{it.sort_order}</Badge>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-2">
                  <a href={`/personalidades/${it.slug}`} target="_blank" rel="noopener" className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1">
                    <ExternalLink className="w-3 h-3" /> Ver
                  </a>
                  <button type="button" className="text-xs text-gold hover:text-foreground inline-flex items-center gap-1" onClick={() => onEdit(it.id)}>
                    <Pencil className="w-3 h-3" /> Editar
                  </button>
                  <button
                    type="button"
                    className="text-xs text-destructive hover:text-red-400 inline-flex items-center gap-1 ml-auto"
                    onClick={async () => {
                      if (!confirm("¿Eliminar esta personalidad?")) return;
                      await del({ data: { id: it.id } });
                      toast.success("Eliminada");
                      listQ.refetch();
                    }}
                  >
                    <Trash2 className="w-3 h-3" /> Borrar
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </aside>
      </main>
    </div>
  );
}
