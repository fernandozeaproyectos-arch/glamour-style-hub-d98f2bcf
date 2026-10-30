import { createFileRoute, Link } from '@tanstack/react-router';
import AdminForm from '@/components/v2/AdminForm';
import { getAdminArticles, getLayoutData } from '@/lib/v2/public.functions';
import { getAdminArticles as fetchArticles } from '@/lib/v2/admin-data.functions';
import { deleteArticle, setArticleStatus, toggleHeadline } from '@/lib/v2/admin.functions';

export const Route = createFileRoute('/admin/noticias/')({
  validateSearch: (search: Record<string, unknown>) => ({
    estado: typeof search.estado === 'string' ? search.estado : 'published',
  }),
  loaderDeps: ({ search }) => ({ estado: search.estado }),
  loader: async ({ deps }) => {
    const [rows, { categories }] = await Promise.all([
      fetchArticles({ data: deps.estado }),
      getLayoutData(),
    ]);
    return { rows, categories };
  },
  component: AdminArticlesPage,
});

function AdminArticlesPage() {
  const { rows, categories } = Route.useLoaderData();
  const { estado: status } = Route.useSearch();

  const tab = (s: string, label: string) => (
    <Link
      key={s}
      to="/admin/noticias"
      search={{ estado: s }}
      className={s === status
        ? 'bg-[linear-gradient(100deg,#f6e9b6,#ecc95f_40%,#c79a2a_70%,#efdc9e)] text-[#151004] font-extrabold text-[11px] uppercase tracking-[0.1em] px-4 py-2 rounded-full'
        : 'border border-line text-muted text-[11px] uppercase tracking-[0.1em] px-4 py-2 rounded-full hover:border-line-gold'}
    >
      {label}
    </Link>
  );

  return (
    <main className="mx-auto w-[93%] max-w-[1240px] py-10">
      <div className="flex justify-between items-center mb-7">
        <h1 className="serif text-[30px] font-semibold">Gestión de noticias</h1>
        <Link to="/admin/noticias/$id" params={{ id: 'nueva' }} className="bg-[linear-gradient(100deg,#f6e9b6,#ecc95f_40%,#c79a2a_70%,#efdc9e)] text-[#151004] font-extrabold text-[11px] uppercase tracking-[0.1em] px-4 py-2.5 rounded-full">
          + Redactar manual
        </Link>
      </div>

      <div className="flex gap-2.5 mb-6">
        {tab('published', 'Publicadas')}
        {tab('draft', 'Borradores')}
        {tab('archived', 'Archivadas')}
        {tab('all', 'Todas')}
      </div>

      <div className="card overflow-hidden">
        {rows.length === 0 ? (
          <p className="text-muted text-center py-12">Sin resultados para este filtro.</p>
        ) : rows.map((a) => (
          <div key={a.id} className="flex flex-col md:flex-row md:items-center gap-4 p-5 border-b border-line last:border-b-0">
            <div className="flex-1 min-w-0">
              <div className="text-[10px] tracking-[0.2em] uppercase text-gold mb-1">
                {a.category_name ?? '—'} · {a.published_at ? new Date(a.published_at).toLocaleDateString('es-CO') : 'sin fecha'} {a.is_headline && '· PRINCIPAL'}
              </div>
              <Link to="/admin/noticias/$id" params={{ id: a.id }} className="serif text-[19px] font-semibold leading-snug hover:text-gold-hi">
                {a.title}
              </Link>
              <div className="text-faint text-[11px] mt-1">/{a.slug}{a.source_name ? ` · fuente: ${a.source_name}` : ''}</div>
            </div>
            <div className="flex gap-2 flex-none">
              <AdminForm action={setArticleStatus}>
                <input type="hidden" name="id" value={a.id} />
                <input type="hidden" name="status" value={a.status === 'published' ? 'archived' : 'published'} />
                <button className="text-[11px] uppercase tracking-wide border border-line px-3 py-1.5 rounded-lg text-muted hover:border-line-gold hover:text-gold-hi transition">
                  {a.status === 'published' ? 'Archivar' : 'Publicar'}
                </button>
              </AdminForm>
              <AdminForm action={toggleHeadline}>
                <input type="hidden" name="id" value={a.id} />
                <input type="hidden" name="is_headline" value={String(!a.is_headline)} />
                <button className="text-[11px] uppercase tracking-wide border border-line px-3 py-1.5 rounded-lg text-muted hover:border-line-gold hover:text-gold-hi transition">
                  {a.is_headline ? 'Quitar principal' : 'Marcar principal'}
                </button>
              </AdminForm>
              <AdminForm action={deleteArticle} confirm={`¿Borrar «${a.title}»? Esta acción no se puede deshacer.`}>
                <input type="hidden" name="id" value={a.id} />
                <button className="text-[11px] uppercase tracking-wide border border-red-900/60 px-3 py-1.5 rounded-lg text-red-400/90 hover:bg-red-950/40 transition">
                  Borrar
                </button>
              </AdminForm>
            </div>
          </div>
        ))}
      </div>

      {categories.length > 0 && (
        <p className="text-faint text-[11px] mt-6">Categorías activas: {categories.map((c) => c.name).join(' · ')}</p>
      )}
    </main>
  );
}
