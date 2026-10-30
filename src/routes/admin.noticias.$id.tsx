import { createFileRoute, Link, notFound, useRouter } from '@tanstack/react-router';
import { useState } from 'react';
import { toast } from 'sonner';
import { getAdminArticle } from '@/lib/v2/admin-data.functions';
import { getLayoutData } from '@/lib/v2/public.functions';
import { updateArticle, createArticle } from '@/lib/v2/admin.functions';
import type { BodyBlock } from '@/lib/v2/types';

export const Route = createFileRoute('/admin/noticias/$id')({
  loader: async ({ params }) => {
    const { categories } = await getLayoutData();
    if (params.id === 'nueva') return { article: null, categories };
    const article = await getAdminArticle({ data: params.id });
    if (!article) throw notFound();
    return { article, categories };
  },
  component: ArticleEditorPage,
});

function bodyToText(body: BodyBlock[] | string | null): string {
  if (!body) return '';
  const blocks: BodyBlock[] = typeof body === 'string'
    ? (() => { try { return JSON.parse(body); } catch { return []; } })()
    : body;
  if (!Array.isArray(blocks)) return '';
  return blocks
    .map((b) => {
      switch (b.type) {
        case 'h2': return `# ${b.text}`;
        case 'p': return b.text;
        case 'quote': return `> ${b.text}`;
        case 'facts':
        case 'list': return b.items.map((i) => `- ${i}`).join('\n');
        default: return '';
      }
    })
    .join('\n\n');
}

function ArticleEditorPage() {
  const { article, categories } = Route.useLoaderData();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const inputCls = 'w-full bg-black/30 border border-line rounded-xl px-4 py-3 text-[14px] outline-none focus:border-gold transition placeholder:text-faint';

  return (
    <main className="mx-auto w-[93%] max-w-[900px] py-10">
      <Link to="/admin/noticias" search={{ estado: 'published' }} className="text-[12px] text-faint hover:text-gold">← Volver a noticias</Link>
      <h1 className="serif text-[30px] font-semibold mt-3 mb-8">{article ? 'Editar noticia' : 'Redactar manualmente'}</h1>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          setBusy(true);
          try {
            if (!String(fd.get('id') ?? '')) await createArticle({ data: fd });
            else await updateArticle({ data: fd });
            toast.success('Noticia guardada.');
            await router.invalidate();
          } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Error al guardar');
          } finally {
            setBusy(false);
          }
        }}
        className="flex flex-col gap-5"
      >
        <input type="hidden" name="id" value={article?.id ?? ''} />

        <div>
          <label className="tiny-caps text-gold font-bold block mb-2">Titular</label>
          <input name="title" required defaultValue={article?.title ?? ''} className={inputCls} placeholder="Titular de la noticia" />
        </div>

        <div>
          <label className="tiny-caps text-gold font-bold block mb-2">Copete (lead)</label>
          <textarea name="lead" rows={2} defaultValue={article?.lead ?? ''} className={inputCls} placeholder="Resumen de 1-2 líneas" />
        </div>

        <div>
          <label className="tiny-caps text-gold font-bold block mb-2">Imagen de portada (URL)</label>
          <input name="image_url" type="url" defaultValue={article?.image_url ?? ''} className={inputCls} placeholder="https://...jpg  (opcional)" />
        </div>

        <div>
          <label className="tiny-caps text-gold font-bold block mb-2">Cuerpo</label>
          <textarea name="body" rows={14} defaultValue={bodyToText(article?.body ?? null)} className={`${inputCls} font-mono text-[13px] leading-relaxed`} placeholder={'Párrafo de entrada...\n\n# Subtítulo\nSubtítulo: desarrollo...\n\n- Hecho uno\n- Hecho dos\n\n> Cita entrecomillada'} />
          <p className="text-faint text-[11px] mt-2">
            Líneas vacías separan bloques · <code># subtítulo</code> · <code>- viñeta</code> · <code>&gt; cita</code>.
          </p>
        </div>

        <div className="grid sm:grid-cols-3 gap-5">
          <div>
            <label className="tiny-caps text-gold font-bold block mb-2">Categoría</label>
            <select name="category_id" defaultValue={article?.category_id ?? ''} className={inputCls}>
              <option value="">— sin categoría —</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="tiny-caps text-gold font-bold block mb-2">Estado</label>
            <select name="status" defaultValue={article?.status ?? 'published'} className={inputCls}>
              <option value="published">Publicada</option>
              <option value="draft">Borrador</option>
              <option value="archived">Archivada</option>
            </select>
          </div>
          <div>
            <label className="tiny-caps text-gold font-bold block mb-2">Impacto (1-5)</label>
            <input type="number" name="impact" min={1} max={5} defaultValue={article?.impact ?? 3} className={inputCls} />
          </div>
        </div>

        <label className="flex items-center gap-3 text-[13px] text-muted">
          <input type="checkbox" name="is_headline" defaultChecked={article?.is_headline ?? false} className="accent-gold" />
          Marcar como historia principal de la portada
        </label>

        <button disabled={busy} className="self-start bg-[linear-gradient(100deg,#f6e9b6,#ecc95f_40%,#c79a2a_70%,#efdc9e)] text-[#151004] font-extrabold text-[12px] uppercase tracking-[0.1em] px-7 py-3.5 rounded-xl hover:brightness-110 transition disabled:opacity-50">
          {busy ? 'Guardando…' : article ? 'Guardar cambios' : 'Publicar noticia'}
        </button>
      </form>
    </main>
  );
}
