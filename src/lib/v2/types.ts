export type BodyBlock =
  | { type: "p"; text: string }
  | { type: "h2"; text: string }
  | { type: "quote"; text: string; author?: string }
  | { type: "facts"; items: string[] }
  | { type: "list"; items: string[] };

export interface Article {
  id: string;
  slug: string;
  title: string;
  lead: string | null;
  body: BodyBlock[];
  image_url: string | null;
  category_id: string | null;
  status: "draft" | "published" | "archived";
  is_headline: boolean;
  impact: number;
  source_name: string | null;
  source_url: string | null;
  published_at: string | null;
  created_at: string;
  updated_at?: string;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  color: string | null;
  sort_order: number | null;
}

export interface Feed {
  id: string;
  name: string;
  url: string;
  category_id: string | null;
  country: "MX" | "US" | "CO" | string | null;
  active: boolean;
  last_fetched_at: string | null;
  last_error: string | null;
}

export interface EventRow {
  agenda_timezone?: string | null;
  agenda_image_credit?: string | null;
  agenda_image_license?: string | null;
  agenda_image_source?: string | null;
  agenda_image_caption?: string | null;

  agenda_date_precision?: "date" | "datetime" | null;
  agenda_starts_on?: string | null;
  agenda_status?: "scheduled" | "cancelled" | "postponed" | null;
  agenda_visible_until?: string | null;

  id: string;
  slug: string;
  title: string;
  description: string | null;
  starts_at: string | null;
  ends_at: string | null;
  country: string | null;
  city: string | null;
  venue: string | null;
  category: string | null;
  ticket_url: string | null;
  source_name: string | null;
  source_url: string | null;
  /** Portada VERIFICADA del evento (crítico: todo evento la tiene). */
  image_url: string | null;
  is_featured: boolean;
  /** Patrones ILIKE (con %) que enlazan este evento con noticias. */
  keywords?: string[];
}

export interface IngestRun {
  id: string;
  ran_at: string;
  items_seen: number;
  generated: number;
  skipped_dupes: number;
  skipped_old: number;
  errors: string[] | null;
  target: number;
}
