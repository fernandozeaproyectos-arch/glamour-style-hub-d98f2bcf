import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { AgendaSource } from "./catalog";
import { dbWrite } from "../db.server";
export interface SourceRow extends AgendaSource {
  next_check_at: string;
  last_checked_at: string | null;
  last_success_at: string | null;
  last_error: string | null;
  last_candidates: number;
  lease_id: string | null;
  lease_until: string | null;
  created_at: string;
}
export interface VenueRow {
  id: string;
  country: string;
  country_name: string;
  city: string;
  name: string;
  venue_key: string;
  timezone: string;
  status: "candidate" | "verified" | "inactive";
  verified_city: string | null;
  source_url: string | null;
  verified_at: string | null;
}
export interface ReviewRow {
  fingerprint: string;
  source_id: string;
  reason: string;
  event: unknown;
  retry_after: string;
  updated_at: string;
}
export interface RunRow {
  id: string;
  started_at: string;
  finished_at: string | null;
  status: string;
  report: unknown;
}
type Table<R> = {
  Row: R & Record<string, unknown>;
  Insert: Partial<R>;
  Update: Partial<R>;
  Relationships: [];
};
type Schema = Omit<Database["public"], "Tables" | "Functions"> & {
  Tables: Database["public"]["Tables"] & {
    ge_agenda_sources: Table<SourceRow>;
    ge_agenda_venues: Table<VenueRow>;
    ge_agenda_reviews: Table<ReviewRow>;
    ge_agenda_runs: Table<RunRow>;
    ge_agenda_cover_reviews: Table<{
      event_id: string;
      reason: string;
      retry_after: string;
      updated_at: string;
    }>;
    ge_agenda_photos: Table<{ subject_key: string; photo: unknown; expires_at: string }>;
  };
  Functions: Database["public"]["Functions"] & {
    ge_reserve_agenda_photo: {
      Args: { p_event_key: string; p_image_url: string; p_event_id: string | null };
      Returns: boolean;
    };
    ge_agenda_cover_repair_queue: { Args: { p_limit: number }; Returns: Record<string, unknown>[] };
    ge_agenda_schedule_status: { Args: Record<string, never>; Returns: unknown };
    ge_claim_agenda_sources: { Args: { p_run_id: string; p_limit: number }; Returns: SourceRow[] };
  };
};
export type AgendaDb = SupabaseClient<{ public: Schema }>;
export async function agendaDb(): Promise<AgendaDb> {
  return (await dbWrite()) as unknown as AgendaDb;
}

/** Preserve the installed v2 RSS agenda until the additive official-source module is installed. */
export async function officialAgendaInstalled(): Promise<boolean> {
  const db = await agendaDb();
  const { error } = await db.from("ge_agenda_sources").select("id").limit(1);
  if (error && ["42P01", "PGRST205"].includes(error.code)) return false;
  if (error) throw new Error(`agenda-install-check-${error.code}`);
  return true;
}
