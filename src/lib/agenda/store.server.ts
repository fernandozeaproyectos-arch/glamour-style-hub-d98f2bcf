import type { AgendaDb } from "./db.server";
import { bundleSchema, type AgendaInput } from "./policy";
import type { Json } from "@/integrations/supabase/types";
export async function saveEvent(db: AgendaDb, input: AgendaInput) {
  const payload = bundleSchema.parse(input);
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
