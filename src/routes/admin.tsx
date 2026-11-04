import { createFileRoute, Outlet, Link, redirect, useLocation } from "@tanstack/react-router";
import { checkAdminSession } from "@/lib/v2/admin-data.functions";
import { SITE_NAME } from "@/lib/v2/seo";

export const Route = createFileRoute("/admin")({
  beforeLoad: async ({ location }) => {
    if (location.pathname.startsWith("/admin/login")) return;
    const { ok } = await checkAdminSession({
      fetch: (input, init) =>
        fetch(input, { ...init, cache: "no-store", credentials: "same-origin" }),
    });
    if (!ok)
      throw redirect({
        to: "/admin/login",
        search:
          new URLSearchParams(location.searchStr).get("session") === "check"
            ? { e: "session" }
            : {},
      });
  },
  head: () => ({
    meta: [{ title: `Admin — ${SITE_NAME}` }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: AdminLayout,
});

function AdminLayout() {
  const pathname = useLocation({ select: (location) => location.pathname });
  const isLogin = pathname === "/admin/login";
  if (isLogin) return <Outlet />;
  return (
    <div className="min-h-svh">
      <div className="border-b border-line bg-card/60">
        <div className="mx-auto w-[93%] max-w-[1240px] h-14 flex items-center justify-between">
          <div className="flex min-w-0 items-center gap-4 overflow-x-auto">
            <Link to="/admin" className="flex-none">
              <img src="/logo-glamour-estilo.png" alt="Glamour & Estilo" className="h-8 w-auto" />
            </Link>
            <Link
              to="/admin/noticias"
              search={{ estado: "published" }}
              className="text-[13px] text-muted hover:text-gold-hi"
            >
              Noticias
            </Link>
            <Link to="/admin/eventos" className="text-[13px] text-muted hover:text-gold-hi">
              Eventos
            </Link>
            <a href="/admin/modelos" className="text-[13px] text-muted hover:text-gold-hi">
              Modelos
            </a>
            <Link to="/admin/fuentes" className="text-[13px] text-muted hover:text-gold-hi">
              Fuentes RSS
            </Link>
            <Link
              to="/admin/instagram"
              search={{ e: undefined, connected: undefined }}
              className="text-[13px] text-muted hover:text-gold-hi"
            >
              Instagram
            </Link>
          </div>
          <form action="/api/public/admin-logout" method="post">
            <button className="text-[12px] text-faint hover:text-red-400 transition">Salir</button>
          </form>
        </div>
      </div>
      <Outlet />
    </div>
  );
}
