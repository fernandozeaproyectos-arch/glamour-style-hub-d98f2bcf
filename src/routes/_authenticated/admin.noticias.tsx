import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getIsAdmin } from "@/lib/talent.functions";
import {
  createNewsArticle,
  listMyNews,
  deleteNewsArticle,
  toggleNewsPublished,
  uploadCoverImage,
  getNewsArticle,
  updateNewsArticle,
} from "@/lib/news.functions";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { LogOut, Trash2, ExternalLink, Pencil, X } from "lucide-react";
import { NewsFileImport } from "@/components/NewsFileImport";
import { RichTextEditor } from "@/components/RichTextEditor";

export const Route = createFileRoute("/_authenticated/admin/noticias")({
  head: () => ({
    meta: [
      { title: "Publicar noticia · Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: AdminNoticias,
});

const CATS = [
  { slug: "certamenes", name: "Certámenes" },
  { slug: "moda", name: "Moda" },
  { slug: "belleza", name: "Belleza" },
  { slug: "celebridades", name: "Celebridades" },
  { slug: "glamour", name: "Glamour" },
  { slug: "turismo", name: "Turismo" },
  { slug: "gastronomia", name: "Gastronomía" },
] as const;

function AdminNoticias() {
  const navigate = useNavigate();
  const checkAdmin = useServerFn(getIsAdmin);
  const create = useServerFn(createNewsArticle);
  const list = useServerFn(listMyNews);
  const del = useServerFn(deleteNewsArticle);
  const toggle = useServerFn(toggleNewsPublished);
  const upload = useServerFn(uploadCoverImage);
  const fetchOne = useServerFn(getNewsArticle);
  const update = useServerFn(updateNewsArticle);

  const adminQ = useQuery({ queryKey: ["is-admin"], queryFn: () => checkAdmin() });
  const listQ = useQuery({
    queryKey: ["my-news"],
    queryFn: () => list(),
    enabled: adminQ.data?.isAdmin === true,
  });

  const [title, setTitle] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [content, setContent] = useState("");
  const [category, setCategory] = useState<typeof CATS[number]["slug"]>("certamenes");
  const [coverUrl, setCoverUrl] = useState("");
  const [coverAlt, setCoverAlt] = useState("");
  const [tagsStr, setTagsStr] = useState("");
  const [author, setAuthor] = useState("Redacción Glamour & Estilo");
  const [isPublished, setIsPublished] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loadingEdit, setLoadingEdit] = useState(false);
  const [formError, setFormError] = useState("");
  const [reviewReason, setReviewReason] = useState<string | null>(null);
  const [editorialVerified, setEditorialVerified] = useState(false);

  function resetForm() {
    setTitle(""); setExcerpt(""); setContent("");
    setCategory("certamenes");
    setCoverUrl(""); setCoverAlt(""); setTagsStr("");
    setAuthor("Redacción Glamour & Estilo");
    setIsPublished(true);
    setEditingId(null);
    setReviewReason(null); setEditorialVerified(false);
  }

  async function onEdit(id: string) {
    setLoadingEdit(true);
    try {
      const a = await fetchOne({ data: { id } });
      setEditingId(a.id);
      setTitle(a.title ?? "");
      setExcerpt(a.excerpt ?? "");
      setContent(a.content ?? "");
      setCategory((a.category_slug as typeof CATS[number]["slug"]) ?? "certamenes");
      setCoverUrl(a.cover_image_url ?? "");
      setCoverAlt(a.cover_image_alt ?? "");
      setTagsStr((a.tags ?? []).join(", "));
      setAuthor(a.author ?? "Redacción Glamour & Estilo");
      setIsPublished(!!a.is_published);
      setReviewReason(a.review_status === "pending" ? a.review_reason ?? "Revisión editorial pendiente" : null);
      setEditorialVerified(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al cargar la noticia");
    } finally {
      setLoadingEdit(false);
    }
  }

  async function onCoverFile(file: File | null) {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp|avif|gif)$/i.test(file.type)) {
      toast.error("Formato no soportado. Usa JPG, PNG, WebP, AVIF o GIF.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast.error("La imagen pesa más de 8 MB.");
      return;
    }
    setUploading(true);
    try {
      const buf = await file.arrayBuffer();
      // arrayBuffer → base64 (chunked para evitar stack overflow)
      const bytes = new Uint8Array(buf);
      let bin = "";
      const CHUNK = 0x8000;
      for (let i = 0; i < bytes.length; i += CHUNK) {
        bin += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + CHUNK)));
      }
      const base64 = btoa(bin);
      const res = await upload({
        data: { filename: file.name, contentType: file.type, base64 },
      });
      setCoverUrl(res.url);
      if (!coverAlt) setCoverAlt(file.name.replace(/\.[^.]+$/, ""));
      toast.success("Imagen cargada");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al subir la imagen");
    } finally {
      setUploading(false);
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    const t = title.trim();
    const ex = excerpt.trim();
    const alt = (coverAlt || title).trim();
    const plainLen = content.replace(/<[^>]+>/g, "").trim().length;

    const fail = (message: string) => {
      setFormError(message);
      toast.error(message);
    };

    if (uploading) return fail("Espera a que termine de subir la imagen.");
    if (t.length < 8) return fail(`El título es muy corto (${t.length}/8).`);
    if (ex.length < 20) return fail(`El resumen es muy corto (${ex.length}/20).`);
    if (!coverUrl) return fail("Debes cargar una imagen de portada.");
    if (alt.length < 4) return fail("El texto alternativo debe tener al menos 4 caracteres.");
    if (plainLen < 80) return fail(`El contenido es muy corto (${plainLen}/80 caracteres).`);
    if (reviewReason && isPublished && !editorialVerified) return fail("Confirma la verificación editorial antes de publicar.");

    setSaving(true);
    try {
      const tags = tagsStr.split(",").map((s) => s.trim()).filter(Boolean);
      const payload = {
        title: t, excerpt: ex, content,
        category_slug: category,
        cover_image_url: coverUrl,
        cover_image_alt: alt,
        tags, author: author.trim() || "Redacción Glamour & Estilo",
        is_published: isPublished,
      };
      if (editingId) {
        await update({ data: { id: editingId, ...payload, editorial_verified: editorialVerified } });
        toast.success("Noticia actualizada");
        resetForm();
        listQ.refetch();
      } else {
        const res = await create({ data: payload });
        toast.success("Noticia publicada");
        resetForm();
        listQ.refetch();
        if (isPublished) window.open(`/articulo/${res.slug}`, "_blank");
      }
    } catch (err) {
      console.error("[admin.noticias] save error", err);
      const message = err instanceof Error ? err.message : "Error al guardar";
      setFormError(message);
      toast.error(message);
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
          <p className="mt-2 text-sm text-muted-foreground">Tu cuenta no tiene permisos de administrador.</p>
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
              {editingId ? "Editar noticia" : "Publicar noticia"}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/admin/personalidades" className="text-xs uppercase tracking-widest text-muted-foreground hover:text-foreground">
              Personalidades
            </Link>
            <Link to="/admin/talento" className="text-xs uppercase tracking-widest text-muted-foreground hover:text-foreground">
              Talento
            </Link>
            <Link to="/admin/instagram" className="text-xs uppercase tracking-widest text-gold-deep hover:text-foreground">
              Instagram
            </Link>
            <Link to="/admin/newsletter" className="text-xs uppercase tracking-widest text-muted-foreground hover:text-foreground">
              Boletín
            </Link>


            <Button onClick={onSignOut} variant="ghost" size="sm">
              <LogOut className="w-4 h-4 mr-2" /> Salir
            </Button>
          </div>
        </div>
      </header>

      <NewsFileImport onImported={() => { void listQ.refetch(); }} />
      <main className="max-w-6xl mx-auto px-4 py-10 grid lg:grid-cols-[1fr_400px] gap-10">
        <form onSubmit={onSubmit} noValidate className="space-y-5 bg-card border border-border p-6">
          {reviewReason && (
            <div className="border border-border bg-secondary p-4 text-sm space-y-3">
              <p><strong>Revisión pendiente:</strong> {reviewReason}</p>
              <p>Completa la información y comprueba sus fuentes y los derechos de la imagen antes de publicar.</p>
              <label className="flex items-start gap-2">
                <input type="checkbox" checked={editorialVerified} onChange={(e) => setEditorialVerified(e.target.checked)} />
                He verificado los hechos, la atribución, el contenido completo y los permisos de texto e imagen.
              </label>
            </div>
          )}
          <div>
            <Label htmlFor="title">Título *</Label>
            <Input id="title" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Categoría *</Label>
              <Select value={category} onValueChange={(v) => setCategory(v as typeof category)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CATS.map((c) => <SelectItem key={c.slug} value={c.slug}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="author">Autor</Label>
              <Input id="author" value={author} onChange={(e) => setAuthor(e.target.value)} />
            </div>
          </div>

          <div>
            <Label htmlFor="excerpt">Resumen / bajada * <span className="text-muted-foreground text-xs">({excerpt.length}/300)</span></Label>
            <Textarea id="excerpt" maxLength={300} rows={2} value={excerpt} onChange={(e) => setExcerpt(e.target.value)} />
          </div>

          <div>
            <Label>Contenido * <span className="text-muted-foreground text-xs">(editor con formato: títulos, negritas, listas, enlaces…)</span></Label>
            <div className="mt-2">
              <RichTextEditor
                value={content}
                onChange={setContent}
                placeholder="Escribe aquí el cuerpo de la noticia. Usa la barra de herramientas para dar formato."
              />
            </div>
            {content.replace(/<[^>]+>/g, "").trim().length < 80 && (
              <p className="text-xs text-muted-foreground mt-1">
                Mínimo 80 caracteres de texto ({content.replace(/<[^>]+>/g, "").trim().length}/80).
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="cover-file">Imagen de portada *</Label>
            <Input
              id="cover-file"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
              disabled={uploading}
              onChange={(e) => onCoverFile(e.target.files?.[0] ?? null)}
            />
            <p className="text-xs text-muted-foreground">
              JPG, PNG, WebP, AVIF o GIF · máx. 8 MB. {uploading && "Subiendo…"}
            </p>
            <details className="text-xs">
              <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                ¿Prefieres pegar una URL?
              </summary>
              <Input
                className="mt-2"
                type="url"
                value={coverUrl}
                onChange={(e) => setCoverUrl(e.target.value)}
                placeholder="https://..."
              />
            </details>
            {coverUrl && (
              <input type="hidden" name="cover_url_set" value="1" />
            )}
          </div>


          <div>
            <Label htmlFor="alt">Texto alternativo de la imagen *</Label>
            <Input id="alt" maxLength={160} value={coverAlt} onChange={(e) => setCoverAlt(e.target.value)} placeholder="Descripción de la foto" />
          </div>

          <div>
            <Label htmlFor="tags">Etiquetas (separadas por coma, máx. 6)</Label>
            <Input id="tags" value={tagsStr} onChange={(e) => setTagsStr(e.target.value)} placeholder="miss universo, venezuela, 2026" />
          </div>

          <div className="flex items-center gap-3">
            <Switch checked={isPublished} onCheckedChange={setIsPublished} id="pub" />
            <Label htmlFor="pub">Publicar inmediatamente</Label>
          </div>

          {coverUrl && (
            <div className="border border-border p-2">
              <img src={coverUrl} alt="" className="w-full h-48 object-cover" onError={(e) => { e.currentTarget.style.opacity = "0.3"; }} />
            </div>
          )}

          {formError && (
            <div className="border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
              {formError}
            </div>
          )}

          <div className="flex gap-2">
            <Button type="submit" disabled={saving || uploading} className="flex-1 bg-ink text-primary-foreground hover:bg-gold hover:text-ink uppercase tracking-widest text-xs h-12 rounded-none">
              {saving ? "Guardando…" : editingId ? "Actualizar noticia" : isPublished ? "Publicar noticia" : "Guardar como borrador"}
            </Button>
            {editingId && (
              <Button type="button" variant="outline" onClick={resetForm} className="h-12 rounded-none uppercase tracking-widest text-xs">
                <X className="w-4 h-4 mr-2" /> Cancelar
              </Button>
            )}
          </div>
        </form>


        <aside className="space-y-4">
          <h2 className="font-display text-xl text-gold">Mesa editorial</h2>
          {listQ.isLoading && <p className="text-sm text-muted-foreground">Cargando…</p>}
          <ul className="space-y-3">
            {(listQ.data?.items ?? []).map((it) => (
              <li key={it.id} className="border border-border bg-card p-3">
                <div className="flex items-start gap-3">
                  {it.cover_image_url && (
                    <img src={it.cover_image_url} alt="" className="w-16 h-16 object-cover flex-shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium line-clamp-2">{it.title}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="outline" className="text-[10px]">{it.category_slug}</Badge>
                      {it.is_published ? (
                        <Badge className="text-[10px] bg-green-700">Publicada</Badge>
                      ) : (
                        <Badge variant="secondary" className="text-[10px]">{it.review_status === "pending" ? "En revisión" : "Borrador"}</Badge>
                      )}
                    </div>
                    {!it.is_published && it.review_reason && <p className="mt-2 text-xs text-muted-foreground">{it.review_reason}</p>}
                    {it.source_url && /^https:\/\//.test(it.source_url) && (
                      <a href={it.source_url} target="_blank" rel="noopener noreferrer" className="text-xs underline">Fuente: {it.source_name}</a>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-2">
                  {it.is_published && <a href={`/articulo/${it.slug}`} target="_blank" rel="noopener" className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1">
                    <ExternalLink className="w-3 h-3" /> Ver
                  </a>}
                  <button
                    type="button"
                    className="text-xs text-gold hover:text-foreground inline-flex items-center gap-1 disabled:opacity-50"
                    disabled={loadingEdit}
                    onClick={() => onEdit(it.id)}
                  >
                    <Pencil className="w-3 h-3" /> Editar
                  </button>
                  <button
                    type="button"
                    className="text-xs text-muted-foreground hover:text-foreground"
                    disabled={!it.is_published && it.review_status === "pending"}
                    onClick={async () => {
                      try {
                        await toggle({ data: { id: it.id, is_published: !it.is_published } });
                        listQ.refetch();
                      } catch (error) { toast.error(error instanceof Error ? error.message : "No se pudo cambiar la publicación"); }
                    }}
                  >
                    {it.is_published ? "Despublicar" : "Publicar"}
                  </button>
                  <button
                    type="button"
                    className="text-xs text-destructive hover:text-red-400 inline-flex items-center gap-1 ml-auto"
                    onClick={async () => {
                      if (!confirm("¿Eliminar esta noticia?")) return;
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
