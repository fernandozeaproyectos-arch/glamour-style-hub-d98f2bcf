import { authorizedCoverCycle } from "./covers/auth.server";
import { receiveGithubNews } from "./github-news.server";

export async function newsInboxHook(request: Request) {
  if (!(await authorizedCoverCycle(request)))
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  try {
    return Response.json(await receiveGithubNews(db), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "GitHub reception failed" },
      { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}