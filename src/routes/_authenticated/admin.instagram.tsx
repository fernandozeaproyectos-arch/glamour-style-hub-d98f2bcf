import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import * as htmlToImage from "html-to-image";
import {
  autoQueueInstagramPosts,
  deleteInstagramPost,
  fetchInstagramImage,
  generateInstagramPost,
  listInstagramCandidates,
  listInstagramPosts,
  publishInstagramPostNow,
  regenerateInstagramPost,
  saveRenderedInstagramPost,
  scheduleInstagramPost,
  setInstagramAutoPublish,
  setInstagramPostStatus,
  unscheduleInstagramPost,
  updateInstagramPost,
} from "@/lib/instagram.functions";
import {
  CATEGORY_LABELS,
  COLOR_HEX,
  DEFAULT_DESIGN,
  INK_COLORS,
  LAYOUTS,
  LINE_SIZES,
  LINE_STYLES,
  MX_TZ_LABEL,
  SLOTS,
  SLOT_LABELS,
  STATUS_LABELS,
  TEXT_ZONES,
  addDays,
  formatMxDate,
  mxToday,
  resolveColor,
  type ColorValue,
  type DesignSpec,
  type InstagramPostRow,
  type Slot,
  type TextLine,
} from "@/lib/instagram/types";
import { PostCanvas } from "@/components/instagram/PostCanvas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Instagram, Plus, RefreshCw, Sparkles, Trash2, Type, Wand2, Calendar as CalIcon, Check, Send, X,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/instagram")({
  head: () => ({
    meta: [
      { title: "Instagram editorial · Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: AdminInstagram,
});

const STATUS_TONE: Record<string, string> = {
  generado: "bg-muted text-foreground",
  revision: "bg-amber-100 text-amber-900",
  aprobado: "bg-emerald-100 text-emerald-900",
  programado: "bg-blue-100 text-blue-900",
  publicado: "bg-ink text-ivory",
  fallido: "bg-red-100 text-red-900",
};

function AdminInstagram() {
  const qc = useQueryClient();
  const [tab, setTab] = useState("generar");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [notes, setNotes] = useState("");

  const postsQuery = useQuery({
    queryKey: ["ig-posts"],
    queryFn: () => listInstagramPosts(),
  });
  const candidatesQuery = useQuery({
    queryKey: ["ig-candidates"],
    queryFn: () => listInstagramCandidates(),
  });

  const posts = (postsQuery.data?.items ?? []) as unknown as InstagramPostRow[];
  const selected = posts.find((p) => p.id === selectedId) ?? null;

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["ig-posts"] });
    qc.invalidateQueries({ queryKey: ["ig-candidates"] });
  };

  const generate = useMutation({
    mutationFn: (articleId: string) =>
      generateInstagramPost({ data: { article_id: articleId, notes: notes || undefined } }),
    onSuccess: (res) => {
      invalidate();
      setSelectedId(res.post.id);
      setTab("editor");
      toast.success("Post editorial generado");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const autoQueue = useMutation({
    mutationFn: () => autoQueueInstagramPosts(),
    onSuccess: (r) => {
      invalidate();
      toast.success(`${r.assigned} post(s) asignados a los próximos horarios libres`);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const autoPublish = useMutation({
    mutationFn: (enabled: boolean) => setInstagramAutoPublish({ data: { enabled } }),
    onSuccess: () => invalidate(),
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/60">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-4 px-5 py-5">
          <div className="flex items-center gap-3">
            <Instagram size={18} className="text-gold-deep" />
            <div>
              <h1 className="font-display text-xl">Instagram editorial</h1>
              <p className="text-[11px] uppercase tracking-[0.24em] text-muted-foreground">
                @glamouryestilo.official · {MX_TZ_LABEL}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-5">
            <label className="flex items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground">
              Publicación automática
              <Switch
                checked={postsQuery.data?.autoPublish ?? false}
                onCheckedChange={(v) => autoPublish.mutate(v)}
              />
            </label>
            <Link to="/admin/noticias" className="text-xs uppercase tracking-widest text-muted-foreground hover:text-foreground">
              Noticias
            </Link>
            <Link to="/admin/personalidades" className="text-xs uppercase tracking-widest text-muted-foreground hover:text-foreground">
              Personalidades
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1500px] px-5 py-8">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="generar">Generar</TabsTrigger>
            <TabsTrigger value="editor">Editor ({posts.length})</TabsTrigger>
            <TabsTrigger value="calendario">Calendario</TabsTrigger>
          </TabsList>

          <TabsContent value="generar" className="pt-6">
            <div className="mb-6 max-w-2xl">
              <Label className="text-xs uppercase tracking-widest">
                Indicaciones para el director de arte (opcional)
              </Label>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                placeholder="Ej: destaca el nombre de la diseñadora, texto a la izquierda"
                className="mt-2"
              />
            </div>
            {candidatesQuery.isLoading && <p className="text-sm text-muted-foreground">Cargando noticias…</p>}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {(candidatesQuery.data?.items ?? []).map((a) => (
                <article key={a.id} className="overflow-hidden rounded-xl border border-border/60">
                  <div className="aspect-[4/3] w-full overflow-hidden bg-muted">
                    {a.cover_image_url && (
                      <img src={a.cover_image_url} alt="" className="h-full w-full object-cover" loading="lazy" />
                    )}
                  </div>
                  <div className="space-y-3 p-4">
                    <p className="text-[10px] uppercase tracking-[0.24em] text-gold-deep">{a.category_slug}</p>
                    <h3 className="font-display text-sm leading-snug line-clamp-3">{a.title}</h3>
                    <Button
                      size="sm"
                      className="w-full"
                      disabled={generate.isPending}
                      onClick={() => generate.mutate(a.id)}
                    >
                      <Sparkles size={14} className="mr-1.5" />
                      Generar post
                    </Button>
                  </div>
                </article>
              ))}
            </div>
            {!candidatesQuery.isLoading && (candidatesQuery.data?.items ?? []).length === 0 && (
              <p className="text-sm text-muted-foreground">
                No hay noticias pendientes de convertir en post.
              </p>
            )}
          </TabsContent>

          <TabsContent value="editor" className="pt-6">
            <div className="grid gap-8 lg:grid-cols-[300px_1fr]">
              <aside className="space-y-2">
                <Button variant="outline" size="sm" className="w-full" onClick={() => setTab("generar")}>
                  <Plus size={14} className="mr-1.5" /> Nuevo post
                </Button>
                <div className="max-h-[70vh] space-y-2 overflow-y-auto pr-1">
                  {posts.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => setSelectedId(p.id)}
                      className={`flex w-full gap-3 rounded-lg border p-2 text-left transition ${
                        selectedId === p.id ? "border-gold-deep bg-muted/50" : "border-border/60 hover:bg-muted/30"
                      }`}
                    >
                      <img src={p.image_url} alt="" className="h-14 w-11 flex-none rounded object-cover" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium">{p.source_title}</p>
                        <Badge className={`mt-1 text-[9px] ${STATUS_TONE[p.status] ?? ""}`}>
                          {STATUS_LABELS[p.status]}
                        </Badge>
                        {p.scheduled_date && p.slot && (
                          <p className="mt-1 text-[10px] text-muted-foreground">
                            {p.scheduled_date} · {SLOT_LABELS[p.slot]}
                          </p>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              </aside>

              {selected ? (
                <PostEditor key={selected.id} post={selected} onChanged={invalidate} />
              ) : (
                <p className="text-sm text-muted-foreground">Selecciona un post para editarlo.</p>
              )}
            </div>
          </TabsContent>

          <TabsContent value="calendario" className="pt-6">
            <CalendarView posts={posts} onChanged={invalidate} onAutoQueue={() => autoQueue.mutate()} />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Editor de post                                                      */
/* ------------------------------------------------------------------ */

function PostEditor({ post, onChanged }: { post: InstagramPostRow; onChanged: () => void }) {
  const [design, setDesign] = useState<DesignSpec>({ ...DEFAULT_DESIGN, ...post.design });
  const [caption, setCaption] = useState(post.caption);
  const [hashtags, setHashtags] = useState((post.hashtags ?? []).join(" "));
  const [imageUrl, setImageUrl] = useState(post.image_url);
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);
  const [notes, setNotes] = useState("");
  const [scheduleDate, setScheduleDate] = useState(post.scheduled_date ?? mxToday());
  const [scheduleSlot, setScheduleSlot] = useState<Slot>(post.slot ?? "07:00");
  const captureRef = useRef<HTMLDivElement>(null);

  const loadImage = useServerFn(fetchInstagramImage);

  useEffect(() => {
    let alive = true;
    setDataUrl(null);
    loadImage({ data: { url: imageUrl } })
      .then((r) => alive && setDataUrl(r.dataUrl))
      .catch((e: Error) => toast.error(e.message));
    return () => {
      alive = false;
    };
  }, [imageUrl, loadImage]);

  useEffect(() => {
    setDesign({ ...DEFAULT_DESIGN, ...post.design });
    setCaption(post.caption);
    setHashtags((post.hashtags ?? []).join(" "));
  }, [post]);

  const save = useMutation({
    mutationFn: () =>
      updateInstagramPost({
        data: {
          id: post.id,
          design,
          caption,
          hashtags: hashtags.split(/\s+/).filter(Boolean).slice(0, 15),
          image_url: imageUrl,
        },
      }),
    onSuccess: () => {
      onChanged();
      toast.success("Cambios guardados");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const regenerate = useMutation({
    mutationFn: (mode: "full" | "headline" | "composition") =>
      regenerateInstagramPost({ data: { id: post.id, mode, notes: notes || undefined } }),
    onSuccess: (res) => {
      setDesign({ ...DEFAULT_DESIGN, ...(res.post.design as unknown as DesignSpec) });
      onChanged();
      toast.success("Diseño regenerado");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const status = useMutation({
    mutationFn: (s: InstagramPostRow["status"]) =>
      setInstagramPostStatus({ data: { id: post.id, status: s } }),
    onSuccess: () => {
      onChanged();
      toast.success("Estado actualizado");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const schedule = useMutation({
    mutationFn: () =>
      scheduleInstagramPost({ data: { id: post.id, date: scheduleDate, slot: scheduleSlot } }),
    onSuccess: () => {
      onChanged();
      toast.success("Post programado");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: () => deleteInstagramPost({ data: { id: post.id } }),
    onSuccess: () => {
      onChanged();
      toast.success("Post eliminado");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const publish = useMutation({
    mutationFn: () => publishInstagramPostNow({ data: { id: post.id } }),
    onSuccess: () => {
      onChanged();
      toast.success("Publicado en Instagram");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  async function renderAndStore() {
    if (!captureRef.current) return;
    setRendering(true);
    try {
      await save.mutateAsync();
      await document.fonts?.ready;
      const jpeg = await htmlToImage.toJpeg(captureRef.current, {
        width: 1080,
        height: 1350,
        quality: 0.94,
        pixelRatio: 1,
        backgroundColor: "#12100e",
      });
      const base64 = jpeg.split(",")[1] ?? "";
      await saveRenderedInstagramPost({ data: { id: post.id, base64 } });
      onChanged();
      toast.success("Render 1080×1350 listo para publicar");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo renderizar");
    } finally {
      setRendering(false);
    }
  }

  const setLine = (i: number, patch: Partial<TextLine>) =>
    setDesign((d) => ({
      ...d,
      lines: d.lines.map((l, idx) => (idx === i ? { ...l, ...patch } : l)),
    }));

  return (
    <div className="grid gap-8 xl:grid-cols-[460px_1fr]">
      {/* Preview */}
      <div className="space-y-4">
        <div className="rounded-xl border border-border/60 bg-muted/20 p-4">
          <p className="mb-3 text-[10px] uppercase tracking-[0.24em] text-muted-foreground">
            Preview real · 1080 × 1350
          </p>
          {dataUrl ? (
            <PostCanvas imageSrc={dataUrl} design={design} scale={0.38} />
          ) : (
            <div className="flex h-[513px] w-[410px] items-center justify-center text-xs text-muted-foreground">
              Cargando fotografía…
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => save.mutate()} disabled={save.isPending}>
            Guardar
          </Button>
          <Button size="sm" variant="outline" onClick={renderAndStore} disabled={rendering || !dataUrl}>
            {rendering ? "Renderizando…" : "Generar render"}
          </Button>
          <Button size="sm" variant="outline" onClick={() => status.mutate("revision")}>
            Revisión
          </Button>
          <Button size="sm" variant="outline" onClick={() => status.mutate("aprobado")}>
            <Check size={14} className="mr-1" /> Aprobar
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => publish.mutate()}
            disabled={publish.isPending || !post.rendered_image_url}
          >
            <Send size={14} className="mr-1" /> Publicar ya
          </Button>
          <Button size="sm" variant="ghost" onClick={() => remove.mutate()}>
            <Trash2 size={14} />
          </Button>
        </div>

        <div className="rounded-xl border border-border/60 p-4">
          <p className="mb-2 text-[10px] uppercase tracking-[0.24em] text-muted-foreground">
            Programar · {MX_TZ_LABEL}
          </p>
          <div className="flex flex-wrap items-end gap-3">
            <Input
              type="date"
              value={scheduleDate}
              onChange={(e) => setScheduleDate(e.target.value)}
              className="w-40"
            />
            <Select value={scheduleSlot} onValueChange={(v) => setScheduleSlot(v as Slot)}>
              <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
              <SelectContent>
                {SLOTS.map((s) => (
                  <SelectItem key={s} value={s}>{SLOT_LABELS[s]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button size="sm" onClick={() => schedule.mutate()} disabled={schedule.isPending}>
              <CalIcon size={14} className="mr-1" /> Programar
            </Button>
          </div>
          {post.error_message && (
            <p className="mt-3 text-xs text-red-700">{post.error_message}</p>
          )}
        </div>

        <details className="rounded-xl border border-border/60 p-4">
          <summary className="cursor-pointer text-[10px] uppercase tracking-[0.24em] text-muted-foreground">
            Ficha de dirección de arte
          </summary>
          <dl className="mt-3 space-y-2 text-xs">
            {Object.entries(post.art_direction ?? {}).map(([k, v]) => (
              <div key={k}>
                <dt className="uppercase tracking-widest text-[9px] text-gold-deep">{k}</dt>
                <dd className="text-muted-foreground">{Array.isArray(v) ? v.join(" · ") : String(v)}</dd>
              </div>
            ))}
          </dl>
        </details>
      </div>

      {/* Controles */}
      <div className="space-y-6">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => regenerate.mutate("full")} disabled={regenerate.isPending}>
            <Wand2 size={14} className="mr-1" /> Regenerar diseño
          </Button>
          <Button size="sm" variant="secondary" onClick={() => regenerate.mutate("headline")} disabled={regenerate.isPending}>
            <Type size={14} className="mr-1" /> Solo titular
          </Button>
          <Button size="sm" variant="secondary" onClick={() => regenerate.mutate("composition")} disabled={regenerate.isPending}>
            <RefreshCw size={14} className="mr-1" /> Solo composición
          </Button>
        </div>
        <Input
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Indicaciones para regenerar (opcional)"
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label className="text-xs uppercase tracking-widest">Layout</Label>
            <Select value={design.layout} onValueChange={(v) => setDesign((d) => ({ ...d, layout: v as DesignSpec["layout"] }))}>
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                {LAYOUTS.map((l) => <SelectItem key={l.id} value={l.id}>{l.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs uppercase tracking-widest">Zona de texto</Label>
            <Select value={design.textZone} onValueChange={(v) => setDesign((d) => ({ ...d, textZone: v as DesignSpec["textZone"] }))}>
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                {TEXT_ZONES.map((z) => <SelectItem key={z} value={z}>{z}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs uppercase tracking-widest">Alineación</Label>
            <Select value={design.align} onValueChange={(v) => setDesign((d) => ({ ...d, align: v as DesignSpec["align"] }))}>
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="left">Izquierda</SelectItem>
                <SelectItem value="center">Centro</SelectItem>
                <SelectItem value="right">Derecha</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs uppercase tracking-widest">Acento</Label>
            <div className="mt-1">
              <ColorField
                label="Acento"
                value={design.accent}
                fallback={COLOR_HEX.gold}
                onChange={(c) => setDesign((d) => ({ ...d, accent: c }))}
              />
            </div>
          </div>
          <div>
            <Label className="text-xs uppercase tracking-widest">Overlay</Label>
            <Select value={design.overlay} onValueChange={(v) => setDesign((d) => ({ ...d, overlay: v as DesignSpec["overlay"] }))}>
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                {["none", "subtle-bottom", "subtle-top", "subtle-left", "subtle-right", "subtle-vignette"].map((o) => (
                  <SelectItem key={o} value={o}>{o}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs uppercase tracking-widest">Categoría visible</Label>
            <Select
              value={design.categoryLabel || "none"}
              onValueChange={(v) => setDesign((d) => ({ ...d, categoryLabel: v === "none" ? "" : v }))}
            >
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Sin categoría</SelectItem>
                {CATEGORY_LABELS.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
              </SelectContent>
            </Select>
            {design.categoryLabel && (
              <div className="mt-2">
                <ColorField
                  label="Color"
                  value={design.categoryColor ?? design.accent}
                  fallback={COLOR_HEX.gold}
                  onChange={(c) => setDesign((d) => ({ ...d, categoryColor: c }))}
                />
              </div>
            )}
          </div>
          <div>
            <Label className="text-xs uppercase tracking-widest">Branding</Label>
            <Select
              value={design.branding.position}
              onValueChange={(v) =>
                setDesign((d) => ({ ...d, branding: { ...d.branding, position: v as DesignSpec["branding"]["position"] } }))
              }
            >
              <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
              <SelectContent>
                {["top-left", "top-center", "top-right", "bottom-left", "bottom-center", "bottom-right"].map((p) => (
                  <SelectItem key={p} value={p}>{p}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <label className="flex items-end gap-2 pb-2 text-xs uppercase tracking-widest">
            <Switch
              checked={design.branding.showTagline}
              onCheckedChange={(v) => setDesign((d) => ({ ...d, branding: { ...d.branding, showTagline: v } }))}
            />
            Tagline
          </label>
        </div>

        <div className="space-y-3 rounded-xl border border-border/60 p-4">
          <p className="text-[10px] uppercase tracking-[0.24em] text-muted-foreground">Titular editorial</p>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={design.kicker ?? ""}
              onChange={(e) => setDesign((d) => ({ ...d, kicker: e.target.value }))}
              placeholder="Kicker (opcional, muy corto)"
              className="min-w-[180px] flex-1"
            />
            <ColorField
              label="Color"
              value={design.kickerColor}
              fallback={design.accent === "ink" ? COLOR_HEX.ink : COLOR_HEX.cream}
              onChange={(c) => setDesign((d) => ({ ...d, kickerColor: c }))}
            />
          </div>
          {design.lines.map((line, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2">
              <Input
                value={line.text}
                onChange={(e) => setLine(i, { text: e.target.value })}
                className="min-w-[180px] flex-1"
              />
              <Select value={line.size} onValueChange={(v) => setLine(i, { size: v as TextLine["size"] })}>
                <SelectTrigger className="w-20"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {LINE_SIZES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={line.style} onValueChange={(v) => setLine(i, { style: v as TextLine["style"] })}>
                <SelectTrigger className="w-24"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {LINE_STYLES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
              <ColorField
                label="Color"
                value={line.color}
                fallback={COLOR_HEX.white}
                onChange={(c) => setLine(i, { color: c })}
              />
              <Button
                size="icon"
                variant="ghost"
                onClick={() => setDesign((d) => ({ ...d, lines: d.lines.filter((_, idx) => idx !== i) }))}
              >
                <X size={14} />
              </Button>
            </div>
          ))}
          {design.lines.length < 5 && (
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                setDesign((d) => ({
                  ...d,
                  lines: [...d.lines, { text: "Nueva línea", size: "lg", style: "serif", color: "white" }],
                }))
              }
            >
              <Plus size={14} className="mr-1" /> Añadir línea
            </Button>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Input
              value={design.subhead ?? ""}
              onChange={(e) => setDesign((d) => ({ ...d, subhead: e.target.value }))}
              placeholder="Subtítulo muy corto (opcional)"
              className="min-w-[180px] flex-1"
            />
            <ColorField
              label="Color"
              value={design.subheadColor ?? design.accent}
              fallback={COLOR_HEX.gold}
              onChange={(c) => setDesign((d) => ({ ...d, subheadColor: c }))}
            />
          </div>
        </div>

        <div className="grid gap-5 rounded-xl border border-border/60 p-4 sm:grid-cols-2">
          <p className="col-span-full text-[10px] uppercase tracking-[0.24em] text-muted-foreground">
            Fotografía · crop y ajustes discretos
          </p>
          <SliderRow label={`Foco X · ${design.crop.focusX}%`} value={design.crop.focusX} min={0} max={100} step={1}
            onChange={(v) => setDesign((d) => ({ ...d, crop: { ...d.crop, focusX: v } }))} />
          <SliderRow label={`Foco Y · ${design.crop.focusY}%`} value={design.crop.focusY} min={0} max={100} step={1}
            onChange={(v) => setDesign((d) => ({ ...d, crop: { ...d.crop, focusY: v } }))} />
          <SliderRow label={`Zoom · ${design.crop.zoom.toFixed(2)}`} value={design.crop.zoom} min={1} max={1.25} step={0.01}
            onChange={(v) => setDesign((d) => ({ ...d, crop: { ...d.crop, zoom: v } }))} />
          <SliderRow label={`Brillo · ${design.image.brightness.toFixed(2)}`} value={design.image.brightness} min={0.8} max={1.2} step={0.01}
            onChange={(v) => setDesign((d) => ({ ...d, image: { ...d.image, brightness: v } }))} />
          <SliderRow label={`Contraste · ${design.image.contrast.toFixed(2)}`} value={design.image.contrast} min={0.85} max={1.2} step={0.01}
            onChange={(v) => setDesign((d) => ({ ...d, image: { ...d.image, contrast: v } }))} />
          <SliderRow label={`Saturación · ${design.image.saturation.toFixed(2)}`} value={design.image.saturation} min={0.7} max={1.2} step={0.01}
            onChange={(v) => setDesign((d) => ({ ...d, image: { ...d.image, saturation: v } }))} />
          <div className="col-span-full">
            <Label className="text-xs uppercase tracking-widest">Cambiar fotografía (URL)</Label>
            <Input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} className="mt-1" />
          </div>
        </div>

        <div className="space-y-3 rounded-xl border border-border/60 p-4">
          <p className="text-[10px] uppercase tracking-[0.24em] text-muted-foreground">Caption de Instagram</p>
          <Textarea value={caption} onChange={(e) => setCaption(e.target.value)} rows={6} />
          <Input value={hashtags} onChange={(e) => setHashtags(e.target.value)} placeholder="#hashtags" />
        </div>
      </div>

      {/* Lienzo oculto a escala real para el render */}
      {dataUrl && (
        <div style={{ position: "fixed", left: -20000, top: 0, pointerEvents: "none" }} aria-hidden>
          <PostCanvas ref={captureRef} imageSrc={dataUrl} design={design} scale={1} />
        </div>
      )}
    </div>
  );
}


/** Selector de color: paleta de marca + hex libre. */
function ColorField({
  label,
  value,
  fallback,
  onChange,
}: {
  label: string;
  value?: ColorValue;
  fallback: string;
  onChange: (color: ColorValue) => void;
}) {
  const hex = resolveColor(value, fallback);
  return (
    <div className="flex items-center gap-2">
      <span className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{label}</span>
      <div className="flex items-center gap-1">
        {INK_COLORS.map((c) => (
          <button
            key={c}
            type="button"
            title={c}
            onClick={() => onChange(c)}
            className={`h-5 w-5 rounded-full border transition ${
              value === c ? "border-foreground ring-2 ring-foreground/30" : "border-border"
            }`}
            style={{ background: COLOR_HEX[c] }}
          />
        ))}
      </div>
      <input
        type="color"
        aria-label={`${label} personalizado`}
        value={hex}
        onChange={(e) => onChange(e.target.value)}
        className="h-6 w-8 cursor-pointer rounded border border-border bg-transparent p-0"
      />
      <Input
        value={hex}
        onChange={(e) => onChange(e.target.value)}
        className="h-7 w-24 font-mono text-xs"
      />
    </div>
  );
}

function SliderRow({
  label, value, min, max, step, onChange,
}: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void }) {
  return (
    <div>
      <Label className="text-[11px] uppercase tracking-widest text-muted-foreground">{label}</Label>
      <Slider
        className="mt-2"
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={([v]) => onChange(v ?? value)}
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Calendario editorial                                                */
/* ------------------------------------------------------------------ */

function CalendarView({
  posts, onChanged, onAutoQueue,
}: { posts: InstagramPostRow[]; onChanged: () => void; onAutoQueue: () => void }) {
  const [days, setDays] = useState(7);
  const today = mxToday();
  const dates = useMemo(() => Array.from({ length: days }, (_, i) => addDays(today, i)), [days, today]);

  const byKey = useMemo(() => {
    const map = new Map<string, InstagramPostRow>();
    for (const p of posts) {
      if (p.scheduled_date && p.slot) map.set(`${p.scheduled_date}#${p.slot}`, p);
    }
    return map;
  }, [posts]);

  const pool = posts.filter((p) => !p.scheduled_date && (p.status === "aprobado" || p.status === "generado" || p.status === "revision"));
  const missing = dates.reduce(
    (acc, d) => acc + SLOTS.filter((s) => !byKey.has(`${d}#${s}`)).length,
    0,
  );

  const assign = useMutation({
    mutationFn: (v: { id: string; date: string; slot: Slot }) =>
      scheduleInstagramPost({ data: v }),
    onSuccess: () => { onChanged(); toast.success("Post asignado al horario"); },
    onError: (e: Error) => toast.error(e.message),
  });

  const unschedule = useMutation({
    mutationFn: (id: string) => unscheduleInstagramPost({ data: { id } }),
    onSuccess: () => { onChanged(); toast.success("Programación cancelada"); },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">
            4 publicaciones diarias · 7 días · {MX_TZ_LABEL}
          </p>
          {missing > 0 ? (
            <p className="mt-1 text-sm text-amber-700">
              Faltan {missing} contenidos para completar el calendario de {days} días.
            </p>
          ) : (
            <p className="mt-1 text-sm text-emerald-700">Calendario completo.</p>
          )}
        </div>
        <div className="flex gap-2">
          <Select value={String(days)} onValueChange={(v) => setDays(Number(v))}>
            <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="7">7 días</SelectItem>
              <SelectItem value="14">14 días</SelectItem>
              <SelectItem value="21">21 días</SelectItem>
            </SelectContent>
          </Select>
          <Button size="sm" variant="outline" onClick={onAutoQueue}>
            Autoprogramar aprobados
          </Button>
        </div>
      </div>

      <div className="space-y-4">
        {dates.map((date) => (
          <div key={date} className="rounded-xl border border-border/60 p-4">
            <p className="mb-3 font-display text-sm capitalize">{formatMxDate(date)}</p>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {SLOTS.map((slot) => {
                const post = byKey.get(`${date}#${slot}`);
                return (
                  <div key={slot} className="rounded-lg border border-border/50 p-3">
                    <p className="mb-2 text-[10px] uppercase tracking-[0.24em] text-gold-deep">
                      {SLOT_LABELS[slot]}
                    </p>
                    {post ? (
                      <div className="space-y-2">
                        <div className="flex gap-2">
                          <img src={post.image_url} alt="" className="h-14 w-11 flex-none rounded object-cover" />
                          <p className="line-clamp-3 text-[11px]">{post.source_title}</p>
                        </div>
                        <Badge className={`text-[9px] ${STATUS_TONE[post.status] ?? ""}`}>
                          {STATUS_LABELS[post.status]}
                        </Badge>
                        {!post.rendered_image_url && post.status !== "publicado" && (
                          <p className="text-[10px] text-amber-700">Falta el render 1080×1350</p>
                        )}
                        {post.status !== "publicado" && (
                          <Button size="sm" variant="ghost" className="h-7 px-2 text-[10px]" onClick={() => unschedule.mutate(post.id)}>
                            Quitar del slot
                          </Button>
                        )}
                      </div>
                    ) : (
                      <Select
                        onValueChange={(id) => assign.mutate({ id, date, slot })}
                        value=""
                      >
                        <SelectTrigger className="h-8 text-[11px]">
                          <SelectValue placeholder="Asignar post…" />
                        </SelectTrigger>
                        <SelectContent>
                          {pool.length === 0 && <SelectItem value="none" disabled>Sin posts disponibles</SelectItem>}
                          {pool.map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.source_title.slice(0, 46)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
