import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  getIsAdmin, listTalentApplications, updateTalentStatus, getSignedTalentFileUrl,
} from "@/lib/talent.functions";
import { TALENT_CATEGORIES, TALENT_AVAILABILITY, TALENT_STATUSES, type TalentStatus } from "@/lib/talent-constants";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Download, FileText, LogOut, Search } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/talento")({
  head: () => ({
    meta: [
      { title: "Directorio de Talento · Admin" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: AdminTalent,
});

type App = {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  city: string;
  state: string;
  instagram: string;
  facebook: string | null;
  tiktok: string | null;
  youtube: string | null;
  website: string | null;
  category: string;
  experience: string | null;
  languages: string | null;
  availability: string[];
  book_url: string | null;
  cv_url: string | null;
  photo_urls: string[];
  status: TalentStatus;
  admin_notes: string | null;
  created_at: string;
};

function AdminTalent() {
  const navigate = useNavigate();
  const fetchIsAdmin = useServerFn(getIsAdmin);
  const fetchList = useServerFn(listTalentApplications);
  const updateStatus = useServerFn(updateTalentStatus);

  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [search, setSearch] = useState("");
  const [city, setCity] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [status, setStatus] = useState<string>("all");
  const [availability, setAvailability] = useState<string>("");
  const [open, setOpen] = useState<App | null>(null);

  useEffect(() => {
    fetchIsAdmin().then(({ isAdmin }) => {
      if (!isAdmin) {
        toast.error("No tienes permisos de administrador");
        navigate({ to: "/" });
      } else setAuthorized(true);
    }).catch(() => {
      navigate({ to: "/auth" });
    });
  }, [fetchIsAdmin, navigate]);

  const query = useQuery({
    queryKey: ["talent-admin", search, city, category, status, availability],
    queryFn: () =>
      fetchList({
        data: {
          search, city,
          category: category as "all",
          status: status as "all",
          availability,
        },
      }),
    enabled: authorized === true,
  });

  const apps = (query.data?.applications ?? []) as App[];

  const counts = useMemo(() => {
    const c: Record<string, number> = { total: apps.length };
    for (const s of TALENT_STATUSES) c[s.value] = 0;
    for (const a of apps) c[a.status] = (c[a.status] ?? 0) + 1;
    return c;
  }, [apps]);

  async function changeStatus(id: string, newStatus: TalentStatus) {
    try {
      await updateStatus({ data: { id, status: newStatus } });
      toast.success("Estado actualizado");
      query.refetch();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error");
    }
  }

  if (authorized === null) {
    return <div className="min-h-screen grid place-items-center text-muted-foreground">Verificando acceso…</div>;
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-ink text-primary-foreground border-b border-gold/20">
        <div className="mx-auto max-w-7xl px-4 py-5 flex items-center justify-between">
          <div>
            <span className="eyebrow">Panel privado</span>
            <h1 className="font-display text-2xl text-gold">Directorio de Talento</h1>
          </div>
          <Button
            variant="ghost"
            className="text-white/80 hover:text-gold"
            onClick={async () => {
              await supabase.auth.signOut();
              navigate({ to: "/auth" });
            }}
          >
            <LogOut size={16} /> Salir
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-10">
        {/* Counts */}
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 mb-8">
          <Stat label="Total" value={counts.total} highlight />
          {TALENT_STATUSES.map((s) => (
            <Stat key={s.value} label={s.label} value={counts[s.value] ?? 0} />
          ))}
        </div>

        {/* Filters */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3 mb-6">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9 rounded-none h-11"
              placeholder="Buscar nombre, email, IG"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Input
            className="rounded-none h-11"
            placeholder="Filtrar por ciudad"
            value={city}
            onChange={(e) => setCity(e.target.value)}
          />
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger className="rounded-none h-11"><SelectValue placeholder="Categoría" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas las categorías</SelectItem>
              {TALENT_CATEGORIES.map((c) => <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="rounded-none h-11"><SelectValue placeholder="Estado" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos los estados</SelectItem>
              {TALENT_STATUSES.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={availability || "all"} onValueChange={(v) => setAvailability(v === "all" ? "" : v)}>
            <SelectTrigger className="rounded-none h-11"><SelectValue placeholder="Disponibilidad" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Cualquier disponibilidad</SelectItem>
              {TALENT_AVAILABILITY.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        {/* Table */}
        <div className="border border-border bg-card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-secondary text-xs uppercase tracking-widest text-foreground/70">
              <tr>
                <th className="text-left px-4 py-3">Nombre</th>
                <th className="text-left px-4 py-3">Ciudad</th>
                <th className="text-left px-4 py-3">Categoría</th>
                <th className="text-left px-4 py-3">Contacto</th>
                <th className="text-left px-4 py-3">Estado</th>
                <th className="text-left px-4 py-3">Fecha</th>
              </tr>
            </thead>
            <tbody>
              {query.isLoading && (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">Cargando…</td></tr>
              )}
              {!query.isLoading && apps.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">Sin resultados</td></tr>
              )}
              {apps.map((a) => {
                const cat = TALENT_CATEGORIES.find((c) => c.value === a.category)?.label ?? a.category;
                return (
                  <tr key={a.id} className="border-t border-border hover:bg-secondary/40 cursor-pointer" onClick={() => setOpen(a)}>
                    <td className="px-4 py-3 font-medium">{a.full_name}</td>
                    <td className="px-4 py-3">{a.city}, {a.state}</td>
                    <td className="px-4 py-3">{cat}</td>
                    <td className="px-4 py-3 text-xs">
                      <div>{a.email}</div>
                      <div className="text-muted-foreground">{a.instagram}</div>
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={a.status} /></td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{new Date(a.created_at).toLocaleDateString("es-MX")}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </main>

      <DetailDialog app={open} onClose={() => setOpen(null)} onStatusChange={changeStatus} />
    </div>
  );
}

function Stat({ label, value, highlight }: { label: string; value: number; highlight?: boolean }) {
  return (
    <div className={`border border-border p-4 ${highlight ? "bg-ink text-primary-foreground" : "bg-card"}`}>
      <div className="text-xs uppercase tracking-widest opacity-70">{label}</div>
      <div className={`mt-1 font-display text-2xl ${highlight ? "text-gold" : "text-foreground"}`}>{value}</div>
    </div>
  );
}

function StatusBadge({ status }: { status: TalentStatus }) {
  const label = TALENT_STATUSES.find((s) => s.value === status)?.label ?? status;
  const tone: Record<TalentStatus, string> = {
    nuevo: "bg-blue-100 text-blue-900",
    en_revision: "bg-amber-100 text-amber-900",
    aprobado: "bg-emerald-100 text-emerald-900",
    vinculado: "bg-gold/20 text-gold-deep",
    no_seleccionado: "bg-muted text-muted-foreground",
  };
  return <Badge className={`rounded-none ${tone[status]}`}>{label}</Badge>;
}

function DetailDialog({
  app, onClose, onStatusChange,
}: { app: App | null; onClose: () => void; onStatusChange: (id: string, s: TalentStatus) => void }) {
  const signFile = useServerFn(getSignedTalentFileUrl);

  async function open(url: string | null) {
    if (!url) return;
    const [bucket, ...rest] = url.split("/");
    const path = rest.join("/");
    try {
      const { url: signed } = await signFile({
        data: { bucket: bucket as "talent-books" | "talent-cvs" | "talent-photos", path },
      });
      window.open(signed, "_blank");
    } catch (e) {
      toast.error("No se pudo abrir el archivo");
    }
  }

  return (
    <Dialog open={Boolean(app)} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto rounded-none">
        {app && (
          <>
            <DialogHeader>
              <DialogTitle className="font-display text-2xl text-gold">{app.full_name}</DialogTitle>
            </DialogHeader>

            <div className="grid sm:grid-cols-2 gap-4 text-sm">
              <Info label="Ciudad">{app.city}, {app.state}</Info>
              <Info label="Email">{app.email}</Info>
              <Info label="Teléfono">{app.phone ?? "—"}</Info>
              <Info label="Instagram">{app.instagram}</Info>
              <Info label="Facebook">{app.facebook ?? "—"}</Info>
              <Info label="TikTok">{app.tiktok ?? "—"}</Info>
              <Info label="YouTube">{app.youtube ?? "—"}</Info>
              <Info label="Sitio web">{app.website ?? "—"}</Info>
              <Info label="Idiomas">{app.languages ?? "—"}</Info>
              <Info label="Disponibilidad">{app.availability.join(", ") || "—"}</Info>
            </div>

            {app.experience && (
              <div>
                <div className="eyebrow mt-2">Experiencia</div>
                <p className="mt-2 font-serif-editorial text-sm whitespace-pre-line">{app.experience}</p>
              </div>
            )}

            <div className="flex flex-wrap gap-2 mt-4">
              {app.book_url && (
                <Button variant="outline" className="rounded-none" onClick={() => open(app.book_url)}>
                  <FileText size={14} /> Book
                </Button>
              )}
              {app.cv_url && (
                <Button variant="outline" className="rounded-none" onClick={() => open(app.cv_url)}>
                  <FileText size={14} /> CV
                </Button>
              )}
            </div>

            {app.photo_urls.length > 0 && (
              <div>
                <div className="eyebrow mt-4">Fotografías</div>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 mt-2">
                  {app.photo_urls.map((u, i) => (
                    <button
                      key={i}
                      onClick={() => open(u)}
                      className="aspect-[3/4] bg-secondary grid place-items-center text-xs text-muted-foreground hover:bg-gold/10"
                    >
                      <Download size={16} /> Foto {i + 1}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="border-t border-border pt-4 mt-4">
              <div className="eyebrow mb-2">Cambiar estado</div>
              <Select value={app.status} onValueChange={(v) => onStatusChange(app.id, v as TalentStatus)}>
                <SelectTrigger className="rounded-none h-11"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TALENT_STATUSES.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Info({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="mt-1">{children}</div>
    </div>
  );
}
