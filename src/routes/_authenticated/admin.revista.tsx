import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { uploadCoverImage } from "@/lib/news.functions";
import { getArticlesInRange, auditRangeDuplicates, listMagazineAds } from "@/lib/magazine.functions";
import { runPreflight, type PreflightResult } from "@/lib/magazine-preflight";
import { proposeCover } from "@/lib/magazine-cover";
import { type MagazineAd } from "@/lib/magazine-ads";
import type { DuplicateReport } from "@/lib/magazine-editorial";
import {
  currentEditionPublishDate,
  defaultEditionTitle,
  editionSlug,
  formatPublishDate,
  formatRangeLabel,
  getEditionDateRange,
  nextEditionPublishDate,
  type MagazineArticle,
  type MagazineEdition,
} from "@/lib/magazine";
import { toast } from "sonner";
import {
  BookOpen, Loader2, Plus, Trash2, Eye, Save, Upload, Download, Sparkles,
  ShieldCheck, AlertTriangle, CheckCircle2, Archive, X,
} from "lucide-react";
import { lazy, Suspense } from "react";

const Flipbook = lazy(() => import("@/components/MagazineFlipbook"));

const STATUS_LABEL: Record<string, string> = {
  draft: "Borrador",
  published: "Publicada",
  archived: "Archivada",
};

export const Route = createFileRoute("/_authenticated/admin/revista")({
  component: AdminRevista,
});

function AdminRevista() {
  const [editions, setEditions] = useState<MagazineEdition[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<MagazineEdition | null>(null);
  const [articles, setArticles] = useState<MagazineArticle[]>([]);
  const [loadingArticles, setLoadingArticles] = useState(false);
  const [saving, setSaving] = useState(false);
  const [creating, setCreating] = useState(false);
  const [runs, setRuns] = useState<
    { id: string; status: string; message: string; edition_slug: string | null; created_at: string }[]
  >([]);
  const fetchRange = useServerFn(getArticlesInRange);
  const fetchDuplicates = useServerFn(auditRangeDuplicates);
  const [duplicates, setDuplicates] = useState<DuplicateReport[]>([]);
  const fetchAds = useServerFn(listMagazineAds);
  const [ads, setAds] = useState<MagazineAd[]>([]);
  const [preflight, setPreflight] = useState<PreflightResult | null>(null);
  const [preview, setPreview] = useState(false);
  const [coverVariant, setCoverVariant] = useState(0);
  const [pdfBusy, setPdfBusy] = useState(false);


  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("magazine_editions")
      .select("*")
      .order("publish_date", { ascending: false });
    if (error) toast.error(error.message);
    setEditions((data ?? []) as MagazineEdition[]);
    const { data: runsData } = await supabase
      .from("magazine_job_runs")
      .select("id,status,message,edition_slug,created_at")
      .order("created_at", { ascending: false })
      .limit(10);
    setRuns((runsData ?? []) as any);
    setLoading(false);
  }, []);


  useEffect(() => {
    load();
    fetchAds()
      .then((r) => setAds(r))
      .catch(() => setAds([]));
  }, [load]);

  useEffect(() => {
    if (!selected) return;
    setLoadingArticles(true);
    fetchRange({ data: { start: selected.range_start, end: selected.range_end } })
      .then((r) => setArticles(r))
      .catch(() => toast.error("No se pudieron cargar las notas del periodo"))
      .finally(() => setLoadingArticles(false));
    fetchDuplicates({ data: { start: selected.range_start, end: selected.range_end } })
      .then(setDuplicates)
      .catch(() => setDuplicates([]));
  }, [selected?.range_start, selected?.range_end]);

  const createEdition = async (publishDate: string) => {
    setCreating(true);
    try {
      const range = getEditionDateRange(publishDate);
      const nextNumber = (editions[0]?.edition_number ?? 0) + 1;
      const { data, error } = await supabase
        .from("magazine_editions")
        .insert({
          edition_number: nextNumber,
          slug: editionSlug(publishDate),
          title: defaultEditionTitle(publishDate),
          publish_date: publishDate,
          range_start: range.start,
          range_end: range.end,
          status: "draft",
          created_by: (await supabase.auth.getUser()).data.user?.id ?? null,
        })
        .select("*")
        .single();
      if (error) throw error;
      toast.success("Edición creada como borrador");
      await load();
      setSelected(data as MagazineEdition);
    } catch (e: any) {
      toast.error(e?.message?.includes("duplicate") ? "Ya existe una edición para esa fecha" : (e?.message ?? "Error"));
    } finally {
      setCreating(false);
    }
  };

  const patch = (p: Partial<MagazineEdition>) =>
    setSelected((s) => (s ? { ...s, ...p } : s));

  const save = async (extra: Partial<MagazineEdition> = {}) => {
    if (!selected) return;
    setSaving(true);
    const payload = { ...selected, ...extra };
    const { error } = await supabase
      .from("magazine_editions")
      .update({
        title: payload.title,
        cover_theme: payload.cover_theme,
        cover_image_url: payload.cover_image_url,
        excluded_slugs: payload.excluded_slugs ?? [],
        status: payload.status,
      })
      .eq("id", payload.id);
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Edición guardada");
    setSelected(payload);
    load();
  };

  const remove = async (id: string) => {
    if (!confirm("¿Eliminar esta edición?")) return;
    const { error } = await supabase.from("magazine_editions").delete().eq("id", id);
    if (error) return toast.error(error.message);
    setSelected(null);
    load();
    toast.success("Edición eliminada");
  };

  const toggleArticle = (slug: string) => {
    if (!selected) return;
    const set = new Set(selected.excluded_slugs ?? []);
    if (set.has(slug)) set.delete(slug);
    else set.add(slug);
    patch({ excluded_slugs: [...set] });
  };

  const included = (list: MagazineArticle[], ed: MagazineEdition | null) =>
    list.filter((a) => !(ed?.excluded_slugs ?? []).includes(a.slug));

  const regenerateCover = () => {
    if (!selected) return;
    const list = included(articles, selected);
    const next = coverVariant + 1;
    const proposal = proposeCover(list, next);
    if (!proposal) return toast.error("No hay notas con imagen para la portada");
    setCoverVariant(next);
    patch({ cover_theme: proposal.headline, cover_image_url: proposal.hero.image });
    toast.success(`Portada propuesta: «${proposal.headline}»`);
  };

  const check = () => {
    if (!selected) return null;
    const result = runPreflight(selected, included(articles, selected), ads, duplicates);
    setPreflight(result);
    return result;
  };

  const publish = () => {
    const result = check();
    if (!result) return;
    if (!result.canPublish) {
      toast.error("La revisión editorial encontró errores que impiden publicar");
      return;
    }
    save({ status: "published" });
  };

  const downloadPdf = async () => {
    if (!selected) return;
    setPdfBusy(true);
    try {
      const { downloadEditionPdf } = await import("@/lib/magazine-pdf");
      await downloadEditionPdf(selected, included(articles, selected), ads);
    } catch {
      toast.error("No se pudo generar el PDF");
    } finally {
      setPdfBusy(false);
    }
  };

  const suggestedCurrent = currentEditionPublishDate();
  const suggestedNext = nextEditionPublishDate();
  const includedArticles = included(articles, selected);

  return (
    <div>
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="headline text-3xl text-ink">Revista quincenal</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Ediciones automáticas con las notas del 1 al 15 y del 16 al fin de mes.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => createEdition(suggestedCurrent)}
            disabled={creating}
            className="inline-flex items-center gap-2 rounded-full bg-brand-deep px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
          >
            {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Generar edición {formatPublishDate(suggestedCurrent)}
          </button>
          <button
            onClick={() => createEdition(suggestedNext)}
            disabled={creating}
            className="inline-flex items-center gap-2 rounded-full border border-border bg-white px-4 py-2.5 text-sm font-semibold text-ink disabled:opacity-60"
          >
            <Plus className="h-4 w-4" /> Próxima ({formatPublishDate(suggestedNext)})
          </button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-6">
        <aside className="rounded-2xl border border-border bg-white p-3 h-fit">
          <p className="px-2 py-1 text-[0.65rem] font-mono uppercase tracking-[0.18em] text-muted-foreground">
            Ediciones
          </p>
          {loading ? (
            <div className="p-6 flex justify-center"><Loader2 className="h-5 w-5 animate-spin text-brand-deep" /></div>
          ) : editions.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">Aún no hay ediciones.</p>
          ) : (
            <ul className="space-y-1">
              {editions.map((e) => (
                <li key={e.id}>
                  <button
                    onClick={() => setSelected(e)}
                    className={`w-full text-left px-3 py-2.5 rounded-lg transition ${selected?.id === e.id ? "bg-brand-deep text-white" : "hover:bg-secondary text-ink"}`}
                  >
                    <p className="text-sm font-semibold truncate">{e.title}</p>
                    <p className={`text-[0.68rem] ${selected?.id === e.id ? "text-white/70" : "text-muted-foreground"}`}>
                      #{e.edition_number} · {STATUS_LABEL[e.status] ?? e.status}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        {!selected ? (
          <div className="rounded-2xl border border-dashed border-border bg-white p-12 text-center">
            <BookOpen className="mx-auto h-8 w-8 text-brand-deep" />
            <p className="mt-3 font-semibold text-ink">Selecciona o genera una edición</p>
            <p className="mt-1 text-sm text-muted-foreground">
              El sistema calcula solo el rango de fechas y las notas incluidas.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="rounded-2xl border border-border bg-white p-5">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <p className="font-mono text-[0.65rem] uppercase tracking-[0.16em] text-brand-deep">
                    Edición {selected.edition_number} · {formatPublishDate(selected.publish_date)}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Periodo: {formatRangeLabel(selected.range_start, selected.range_end)}
                  </p>
                </div>
                <div className="flex gap-2">
                  {selected.status === "published" && (
                    <Link
                      to="/revista/$slug"
                      params={{ slug: selected.slug }}
                      target="_blank"
                      className="inline-flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-xs font-semibold text-ink"
                    >
                      <Eye className="h-3.5 w-3.5" /> Ver
                    </Link>
                  )}
                  <button
                    onClick={() => remove(selected.id)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-red-200 px-4 py-2 text-xs font-semibold text-red-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Eliminar
                  </button>
                </div>
              </div>

              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-semibold text-ink">Título de la edición</span>
                  <input
                    value={selected.title}
                    onChange={(e) => patch({ title: e.target.value })}
                    className="mt-1.5 w-full rounded-lg border border-border px-3 py-2.5 text-sm focus:outline-none focus:border-brand-deep"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-semibold text-ink">Tema de portada</span>
                  <input
                    value={selected.cover_theme ?? ""}
                    onChange={(e) => patch({ cover_theme: e.target.value })}
                    placeholder="Ej. El nuevo mapa industrial de Jalisco"
                    className="mt-1.5 w-full rounded-lg border border-border px-3 py-2.5 text-sm focus:outline-none focus:border-brand-deep"
                  />
                </label>
              </div>

              <div className="mt-4">
                <span className="text-xs font-semibold text-ink">Imagen de portada</span>
                <div className="mt-1.5">
                  <CoverUploader
                    value={selected.cover_image_url ?? ""}
                    onChange={(url: string) => patch({ cover_image_url: url })}
                  />
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                <button
                  onClick={() => save()}
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Guardar borrador
                </button>
                <button
                  onClick={regenerateCover}
                  className="inline-flex items-center gap-2 rounded-full border border-border bg-white px-5 py-2.5 text-sm font-semibold text-ink"
                >
                  <Sparkles className="h-4 w-4" /> Regenerar portada
                </button>
                <button
                  onClick={() => setPreview(true)}
                  className="inline-flex items-center gap-2 rounded-full border border-border bg-white px-5 py-2.5 text-sm font-semibold text-ink"
                >
                  <Eye className="h-4 w-4" /> Vista previa
                </button>
                <button
                  onClick={downloadPdf}
                  disabled={pdfBusy}
                  className="inline-flex items-center gap-2 rounded-full border border-border bg-white px-5 py-2.5 text-sm font-semibold text-ink disabled:opacity-60"
                >
                  {pdfBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} PDF
                </button>
                <button
                  onClick={() => check()}
                  className="inline-flex items-center gap-2 rounded-full border border-brand-deep/40 bg-white px-5 py-2.5 text-sm font-semibold text-brand-deep"
                >
                  <ShieldCheck className="h-4 w-4" /> Revisión editorial
                </button>
                {selected.status === "published" ? (
                  <>
                    <button
                      onClick={() => save({ status: "draft" })}
                      className="rounded-full border border-border px-5 py-2.5 text-sm font-semibold text-ink"
                    >
                      Volver a borrador
                    </button>
                    <button
                      onClick={() => save({ status: "archived" })}
                      className="inline-flex items-center gap-2 rounded-full border border-border px-5 py-2.5 text-sm font-semibold text-muted-foreground"
                    >
                      <Archive className="h-4 w-4" /> Archivar
                    </button>
                  </>
                ) : (
                  <button
                    onClick={publish}
                    className="inline-flex items-center gap-2 rounded-full bg-brand px-5 py-2.5 text-sm font-bold text-ink"
                  >
                    <Upload className="h-4 w-4" /> Publicar edición
                  </button>
                )}
              </div>

              {preflight && (
                <div className="mt-5 rounded-xl border border-border bg-paper p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-display text-sm font-semibold text-ink">
                      Revisión editorial automática
                    </p>
                    <p className="font-mono text-[0.65rem] uppercase tracking-[0.16em] text-muted-foreground">
                      {preflight.pages} páginas · {preflight.errors} errores · {preflight.warnings} avisos
                    </p>
                  </div>
                  <ul className="mt-3 space-y-1.5">
                    {preflight.checks.map((c) => (
                      <li key={c.id} className="flex items-start gap-2 text-xs">
                        {c.level === "ok" ? (
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        ) : c.level === "warn" ? (
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                        ) : (
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
                        )}
                        <span className="min-w-0">
                          <span
                            className={
                              c.level === "error"
                                ? "font-semibold text-red-700"
                                : c.level === "warn"
                                  ? "font-semibold text-amber-700"
                                  : "text-ink"
                            }
                          >
                            {c.label}
                          </span>
                          <span className="text-muted-foreground"> — {c.detail}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-border bg-white p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold text-ink">
                  Notas del periodo ({includedArticles.length} incluidas de {articles.length})
                </h2>
                {loadingArticles && <Loader2 className="h-4 w-4 animate-spin text-brand-deep" />}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Orden automático por jerarquía editorial: nota principal, destacadas, secundarias y
                breves. Desmarca las notas que no quieras en el flipbook.
              </p>

              {duplicates.length > 0 && (
                <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3">
                  <p className="text-xs font-semibold text-amber-900">
                    {duplicates.length} nota(s) duplicada(s) descartada(s) automáticamente
                  </p>
                  <ul className="mt-1 space-y-1">
                    {duplicates.map((d) => (
                      <li key={d.slug} className="text-[0.7rem] text-amber-800">
                        «{d.title}» — {d.reason} ({Math.round(d.similarity * 100)}%)
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <ul className="mt-4 divide-y divide-border max-h-[520px] overflow-auto">
                {articles.map((a) => {
                  const excluded = (selected.excluded_slugs ?? []).includes(a.slug);
                  return (
                    <li key={a.slug} className="py-3 flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={!excluded}
                        onChange={() => toggleArticle(a.slug)}
                        className="mt-1 h-4 w-4 accent-[color:var(--brand-deep)]"
                      />
                      {a.image && (
                        <img src={a.image} alt="" className="h-12 w-16 rounded object-cover flex-none" />
                      )}
                      <div className="min-w-0">
                        <p className={`text-sm font-medium leading-snug ${excluded ? "line-through text-muted-foreground" : "text-ink"}`}>
                          {a.title}
                        </p>
                        <p className="text-[0.7rem] text-muted-foreground">
                          {a.date} · {a.category}
                        </p>
                        {a.tier && (
                          <span className="mt-1 inline-flex rounded-full bg-paper px-2 py-0.5 font-mono text-[0.55rem] uppercase tracking-[0.14em] text-brand-deep">
                            {a.tier}
                          </span>
                        )}
                      </div>
                    </li>
                  );
                })}
                {!loadingArticles && articles.length === 0 && (
                  <li className="py-6 text-sm text-muted-foreground">
                    No hay notas publicadas en este periodo.
                  </li>
                )}
              </ul>
            </div>
          </div>
        )}
      </div>

      {preview && selected && (
        <div className="fixed inset-0 z-50 flex flex-col bg-ink/90 backdrop-blur-sm">
          <div className="flex items-center justify-between px-5 py-3 text-white">
            <p className="font-mono text-[0.65rem] uppercase tracking-[0.18em] text-brand">
              Vista previa · {selected.title}
            </p>
            <button
              onClick={() => setPreview(false)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/25 text-white"
              aria-label="Cerrar vista previa"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 overflow-auto bg-paper p-4">
            <Suspense
              fallback={
                <div className="flex justify-center py-24">
                  <Loader2 className="h-6 w-6 animate-spin text-brand-deep" />
                </div>
              }
            >
              <Flipbook edition={selected} articles={includedArticles} ads={ads} />
            </Suspense>
          </div>
        </div>
      )}

      <div className="mt-6 rounded-2xl border border-border bg-white p-5">
        <h2 className="font-display text-lg font-semibold text-ink">Publicación automática</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          El sistema genera y publica la edición los días 1 y 16 a las 6:00 a.m. (CDMX). Si falla o
          no hay notas suficientes, se envía una alerta por correo a los administradores.
        </p>
        <ul className="mt-4 divide-y divide-border">
          {runs.map((r) => (
            <li key={r.id} className="py-2.5 flex items-start gap-3">
              <span
                className={`mt-0.5 rounded-full px-2 py-0.5 text-[0.6rem] font-mono uppercase tracking-wider ${
                  r.status === "success"
                    ? "bg-emerald-100 text-emerald-700"
                    : r.status === "skipped"
                      ? "bg-secondary text-muted-foreground"
                      : "bg-red-100 text-red-700"
                }`}
              >
                {r.status}
              </span>
              <div className="min-w-0">
                <p className="text-sm text-ink">{r.message}</p>
                <p className="text-[0.68rem] text-muted-foreground">
                  {new Date(r.created_at).toLocaleString("es-MX")}
                  {r.edition_slug ? ` · ${r.edition_slug}` : ""}
                </p>
              </div>
            </li>
          ))}
          {runs.length === 0 && (
            <li className="py-4 text-sm text-muted-foreground">Aún no hay ejecuciones registradas.</li>
          )}
        </ul>
      </div>
    </div>

  );
}


/** Carga de portada al bucket de la revista, con vista previa editorial. */
function CoverUploader({ value, onChange }: { value: string; onChange: (url: string) => void }) {
  const upload = useServerFn(uploadCoverImage);
  const [busy, setBusy] = useState(false);

  const pick = async (file: File | null) => {
    if (!file) return;
    setBusy(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
        reader.onerror = () => reject(new Error("No se pudo leer el archivo."));
        reader.readAsDataURL(file);
      });
      const res = await upload({
        data: { filename: file.name, contentType: file.type, base64 },
      });
      const url = (res as { url?: string })?.url ?? "";
      if (!url) throw new Error("La carga no devolvió una URL.");
      onChange(url);
      toast.success("Portada cargada.");
    } catch (e: any) {
      toast.error(e?.message ?? "No se pudo cargar la portada.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-4">
      {value ? (
        <img
          src={value}
          alt="Portada de la edición"
          className="h-28 w-20 rounded-md object-cover ring-1 ring-border"
        />
      ) : (
        <div className="flex h-28 w-20 items-center justify-center rounded-md bg-cream text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
          Sin foto
        </div>
      )}
      <div className="flex flex-col gap-2">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-gold px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-gold-deep">
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
          {busy ? "Cargando" : "Subir portada"}
          <input
            type="file"
            accept="image/*"
            className="hidden"
            disabled={busy}
            onChange={(e) => pick(e.target.files?.[0] ?? null)}
          />
        </label>
        {value && (
          <button
            type="button"
            onClick={() => onChange("")}
            className="text-left text-[11px] uppercase tracking-[0.18em] text-muted-foreground hover:text-foreground"
          >
            Quitar imagen
          </button>
        )}
      </div>
    </div>
  );
}
