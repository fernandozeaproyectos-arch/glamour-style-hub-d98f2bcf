import type { AgendaDb } from "./db.server";
import { bundleSchema, type AgendaInput } from "./policy";
import type { Json } from "@/integrations/supabase/types";
export async function saveEvent(db: AgendaDb, input: AgendaInput) {
  const payload = bundleSchema.parse(input);
  if (payload.event.image_url) {
    const { prepareCover } = await import("../covers/prepare.server");
    const cover = await prepareCover(
      db as unknown as import("../covers/db.server").CoverDb,
      payload.event.image_url,
      {
        alt: payload.event.image_alt ?? "Fotografía de archivo",
        sourceUrl: payload.event.image_source_url ?? undefined,
        credit: payload.event.image_credit ?? undefined,
        license: payload.event.image_license ?? undefined,
        licenseUrl: payload.event.image_license_url ?? undefined,
        permission: payload.event.image_permission ?? undefined,
      },
    );
    payload.event.image_url = cover.url;
    payload.event.image_credit = cover.asset.credit;
    payload.event.image_license = cover.asset.license;
    payload.event.image_license_url = cover.asset.license_url || null;
    payload.event.image_source_url = cover.asset.source_url;
    payload.event.image_permission = cover.asset.permission;
  }
  const { data: id, error } = await db.rpc("agenda_save_event", {
    payload: payload as unknown as Json,
  });
  if (error) throw new Error(error.message);
  return {
    id,
    url: `https://glamouryestilo.com/agenda/evento/${payload.event.slug}`,
    is_published: payload.event.is_published,
  };
}
