import type { CoverDb } from "./db.server";
import { COVER_BUCKET, managedCoverId } from "./policy";
import { downloadCover, resolveCommons } from "./prepare.server";
export async function serveCover(db: CoverDb, raw: string): Promise<Response> {
  const id = managedCoverId(raw);
  let bytes: BodyInit;
  let contentType: string;
  if (id) {
    const record = await db.from("cover_assets").select("*").eq("id", id).maybeSingle();
    if (record.error || !record.data) return new Response(null, { status: 503 });
    const file = await db.storage.from(COVER_BUCKET).download(record.data.storage_path);
    if (file.error || !file.data) return new Response(null, { status: 503 });
    bytes = file.data;
    contentType = record.data.content_type;
  } else {
    const project = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL;
    if (!project) return new Response(null, { status: 503 });
    const url = new URL(raw, "https://glamouryestilo.com");
    // Refresh only the editorial cover bucket on our own project, never arbitrary private files.
    if (
      url.origin === new URL(project).origin &&
      /^\/storage\/v1\/object\/(?:sign|public)\/article-covers\//.test(url.pathname)
    ) {
      const path = decodeURIComponent(
        url.pathname.replace(/^\/storage\/v1\/object\/(?:sign|public)\/article-covers\//, ""),
      );
      const fresh = await db.storage.from("article-covers").createSignedUrl(path, 120);
      if (fresh.error || !fresh.data) return new Response(null, { status: 503 });
      raw = fresh.data.signedUrl;
    }
    const resolved = await resolveCommons(raw, { alt: "Fotografía" });
    const file = await downloadCover(
      resolved.url,
      project,
      fetch,
      process.env.COVER_IMAGE_ALLOWED_HOSTS ?? "",
    );
    bytes = file.bytes as unknown as BodyInit;
    contentType = file.type;
  }
  return new Response(bytes, {
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=300, s-maxage=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
