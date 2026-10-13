/** Hooks are authenticated; neither a crawler nor a public GET can publish news. */
export async function editorialHook(request: Request, dryRun: boolean): Promise<Response> {
  const expected = process.env.EDITORIAL_CRON_SECRET;
  if (!expected)
    return Response.json({ error: "Automatización pendiente de configurar" }, { status: 503 });
  const supplied = request.headers.get("x-editorial-key") ?? "";
  if (supplied.length > 512 || !(await equalSecret(supplied, expected))) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    if (dryRun && new URL(request.url).searchParams.get("status") === "1") {
      return Response.json(
        { ...editorialRuntimeConfig(), dryRun: true, inserted: 0, published: 0 },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    if (dryRun && new URL(request.url).searchParams.get("drafts") === "1") {
      const { editorialReviewBundle } = await import("./review-bundle.server");
      return Response.json(await editorialReviewBundle(), {
        headers: { "Cache-Control": "no-store" },
      });
    }
    const photoSubject = dryRun ? new URL(request.url).searchParams.get("photo") : null;
    if (photoSubject !== null) {
      if (photoSubject.trim().length < 3 || photoSubject.length > 200 || /[<>]/.test(photoSubject))
        return Response.json({ error: "Nombre de protagonista inválido" }, { status: 400 });
      const { findCommonsPhoto } = await import("./sources/commons-photo.server");
      const warnings: string[] = [];
      const photo = await findCommonsPhoto(
        photoSubject.trim(),
        (issue) => warnings.push(issue),
        fetch,
        "person",
      );
      return Response.json(
        { photograph: photo ?? null, warnings, inserted: 0, published: 0 },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    const { runEditorialCycle } = await import("./orchestrator.server");
    const inspectWhilePaused = dryRun && new URL(request.url).searchParams.get("inspect") === "1";
    const pilot = new URL(request.url).searchParams.get("pilot") === "1";
    return Response.json(
      {
        ...editorialRuntimeConfig(),
        ...(await runEditorialCycle({ dryRun, inspectWhilePaused, pilot })),
      },
      {
        headers: { "Cache-Control": "no-store" },
      },
    );
  } catch (error) {
    console.error("[editorial] cycle failed", error instanceof Error ? error.message : "unknown");
    return Response.json(
      { error: "No se completó el ciclo editorial; consultar registros" },
      { status: 500 },
    );
  }
}

async function equalSecret(a: string, b: string): Promise<boolean> {
  const digest = (value: string) =>
    crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  const [aHash, bHash] = await Promise.all([digest(a), digest(b)]);
  const x = new Uint8Array(aHash),
    y = new Uint8Array(bHash);
  let difference = 0;
  for (let i = 0; i < x.length; i++) difference |= x[i] ^ y[i];
  return difference === 0;
}
import { editorialRuntimeConfig } from "./runtime-config.server";
