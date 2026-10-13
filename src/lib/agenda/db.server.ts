import type { SupabaseClient } from "@supabase/supabase-js";
import type { Json } from "@/integrations/supabase/types";
import type { Database } from "@/integrations/supabase/types";
import type { AgendaEvent, AgendaSource, City, Venue, Occurrence, Change } from "./types";

type Table<T> = { Row: T; Insert: Partial<T>; Update: Partial<T>; Relationships: [] };
export type AgendaDatabase = Omit<Database, "public"> & {
  public: Omit<Database["public"], "Tables" | "Functions"> & {
    Tables: Database["public"]["Tables"] & {
      agenda_cities: Table<City>;
      agenda_venues: Table<Venue>;
      agenda_sources: Table<AgendaSource>;
      agenda_source_pages: Table<{
        id: string;
        source_id: string;
        url: string;
        next_check_at: string;
        last_checked_at: string | null;
        last_result: string | null;
      }>;
      agenda_events: Table<AgendaEvent>;
      agenda_occurrences: Table<Occurrence>;
      agenda_changes: Table<Change>;
      agenda_checks: Table<{
        id: string;
        source_id: string;
        checked_at: string;
        result: string;
        items: number;
      }>;
    };
    Functions: Database["public"]["Functions"] & {
      agenda_save_event: { Args: { payload: Json }; Returns: string };
      agenda_search_events: { Args: { filters: Json }; Returns: Json[] };
      agenda_coverage: { Args: Record<string, never>; Returns: Json[] };
    };
  };
};
export type AgendaDb = SupabaseClient<AgendaDatabase>;
export async function adminAgendaDb(): Promise<AgendaDb> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as AgendaDb;
}
