import type { SupabaseClient } from "@supabase/supabase-js";
import type { AgendaDatabase } from "../agenda/db.server";
type Table<T> = { Row: T; Insert: Partial<T>; Update: Partial<T>; Relationships: [] };
export type CoverAsset = {
  id: string;
  storage_path: string;
  share_path: string | null;
  content_type: string;
  bytes: number;
  original_url: string;
  source_url: string;
  credit: string;
  license: string;
  license_url: string;
  permission: string;
  alt: string;
  checked_at: string;
};
export type CoverJob = {
  id: string;
  kind: "article" | "agenda";
  entity_id: string;
  next_check_at: string;
  attempts: number;
  status: string;
  last_error: string | null;
};
export type CoverDatabase = Omit<AgendaDatabase, "public"> & {
  public: Omit<AgendaDatabase["public"], "Tables" | "Functions"> & {
    Tables: AgendaDatabase["public"]["Tables"] & {
      cover_assets: Table<CoverAsset>;
      cover_jobs: Table<CoverJob>;
    };
    Functions: AgendaDatabase["public"]["Functions"] & {
      claim_cover_jobs: { Args: { batch_size: number }; Returns: CoverJob[] };
      cover_is_published: { Args: { asset_id: string }; Returns: boolean };
    };
  };
};
export type CoverDb = SupabaseClient<CoverDatabase>;
