export const EVENT_TYPES = [
  "concert",
  "festival",
  "theater",
  "dance",
  "comedy",
  "family",
  "fair",
  "immersive",
  "special",
] as const;
export const EVENT_LABELS: Record<string, string> = {
  concert: "Conciertos",
  festival: "Festivales",
  theater: "Teatro y musicales",
  dance: "Danza y ópera",
  comedy: "Comedia",
  family: "Familiares",
  fair: "Ferias y fiestas",
  immersive: "Experiencias",
  special: "Eventos especiales",
};
export const STATUS_LABELS: Record<string, string> = {
  confirmed: "Confirmado",
  rescheduled: "Reprogramado",
  postponed: "Pospuesto",
  cancelled: "Cancelado",
  finished: "Finalizado",
};
export type EventStatus = "confirmed" | "rescheduled" | "postponed" | "cancelled" | "finished";
export type City = {
  aliases?: string[];
  id: string;
  slug: string;
  name: string;
  region: string;
  country_code: string;
  country_name: string;
  time_zone: string;
  priority: number;
};
export type Venue = {
  id: string;
  slug: string;
  name: string;
  aliases: string[];
  city_id: string;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  kind: string;
  website: string | null;
  capacity: number | null;
  verified_at: string | null;
  is_verified: boolean;
};
export type AgendaSource = {
  id: string;
  name: string;
  url: string;
  city_id: string | null;
  format: "jsonld" | "rss" | "ticketmaster" | "manual";
  enabled: boolean;
  permission_note: string | null;
  verified_at: string | null;
  next_check_at: string;
  last_checked_at: string | null;
  last_result: string | null;
};
export type AgendaEvent = {
  id: string;
  slug: string;
  identity_key: string;
  source_id: string | null;
  venue_id: string;
  name: string;
  artists: string[];
  genres: string[];
  category: string;
  description: string;
  series_name: string | null;
  season_start: string | null;
  season_end: string | null;
  status: EventStatus;
  is_published: boolean;
  source_url: string;
  verified_at: string;
  updated_at: string;
  image_url: string | null;
  image_alt: string | null;
  image_credit: string | null;
  image_license: string | null;
  image_license_url: string | null;
  image_source_url: string | null;
  image_permission: string | null;
  related_article_ids: string[];
};
export type Occurrence = {
  id: string;
  event_id: string;
  source_key: string;
  local_date: string;
  local_time: string | null;
  time_zone: string;
  start_at: string | null;
  end_at: string | null;
  status: EventStatus;
  artists: string[];
  price_min: number | null;
  price_max: number | null;
  currency: string | null;
  fees_included: boolean | null;
  ticket_url: string | null;
  seller: string | null;
  sales_status: "unknown" | "upcoming" | "available" | "sold_out" | "closed";
  ticket_checked_at: string | null;
  ticket_check_result: string | null;
  source_url: string;
  verified_at: string;
};
export type EventBundle = {
  event: AgendaEvent;
  venue: Venue;
  city: City;
  occurrences: Occurrence[];
};
export type Change = {
  id: string;
  event_id: string;
  source_url: string;
  checked_at: string;
  changes: import("@/integrations/supabase/types").Json;
  kind: string;
};
export type Coverage = {
  city_id: string;
  city: string;
  country: string;
  venues: number;
  verified_venues: number;
  verified_sources: number;
  pending_events: number;
  upcoming_events: number;
  recent_updates: number;
  valid_ticket_links: number;
  missing_photo: number;
};
