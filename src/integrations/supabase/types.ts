export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      agenda_changes: {
        Row: {
          changes: Json
          checked_at: string
          event_id: string | null
          id: string
          kind: string
          source_url: string
        }
        Insert: {
          changes: Json
          checked_at?: string
          event_id?: string | null
          id?: string
          kind: string
          source_url: string
        }
        Update: {
          changes?: Json
          checked_at?: string
          event_id?: string | null
          id?: string
          kind?: string
          source_url?: string
        }
        Relationships: [
          {
            foreignKeyName: "agenda_changes_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "agenda_events"
            referencedColumns: ["id"]
          },
        ]
      }
      agenda_checks: {
        Row: {
          checked_at: string
          id: string
          items: number
          result: string
          source_id: string
        }
        Insert: {
          checked_at?: string
          id?: string
          items?: number
          result: string
          source_id: string
        }
        Update: {
          checked_at?: string
          id?: string
          items?: number
          result?: string
          source_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "agenda_checks_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "agenda_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      agenda_cities: {
        Row: {
          aliases: string[]
          country_code: string
          country_name: string
          id: string
          name: string
          priority: number
          region: string
          slug: string
          time_zone: string
        }
        Insert: {
          aliases?: string[]
          country_code: string
          country_name: string
          id: string
          name: string
          priority?: number
          region: string
          slug: string
          time_zone: string
        }
        Update: {
          aliases?: string[]
          country_code?: string
          country_name?: string
          id?: string
          name?: string
          priority?: number
          region?: string
          slug?: string
          time_zone?: string
        }
        Relationships: []
      }
      agenda_events: {
        Row: {
          artists: string[]
          category: string
          description: string
          genres: string[]
          id: string
          identity_key: string
          image_alt: string | null
          image_credit: string | null
          image_license: string | null
          image_license_url: string | null
          image_permission: string | null
          image_source_url: string | null
          image_url: string | null
          is_published: boolean
          name: string
          related_article_ids: string[]
          season_end: string | null
          season_start: string | null
          series_name: string | null
          slug: string
          source_id: string | null
          source_url: string
          status: string
          updated_at: string
          venue_id: string
          verified_at: string
        }
        Insert: {
          artists?: string[]
          category: string
          description?: string
          genres?: string[]
          id?: string
          identity_key: string
          image_alt?: string | null
          image_credit?: string | null
          image_license?: string | null
          image_license_url?: string | null
          image_permission?: string | null
          image_source_url?: string | null
          image_url?: string | null
          is_published?: boolean
          name: string
          related_article_ids?: string[]
          season_end?: string | null
          season_start?: string | null
          series_name?: string | null
          slug: string
          source_id?: string | null
          source_url: string
          status?: string
          updated_at?: string
          venue_id: string
          verified_at: string
        }
        Update: {
          artists?: string[]
          category?: string
          description?: string
          genres?: string[]
          id?: string
          identity_key?: string
          image_alt?: string | null
          image_credit?: string | null
          image_license?: string | null
          image_license_url?: string | null
          image_permission?: string | null
          image_source_url?: string | null
          image_url?: string | null
          is_published?: boolean
          name?: string
          related_article_ids?: string[]
          season_end?: string | null
          season_start?: string | null
          series_name?: string | null
          slug?: string
          source_id?: string | null
          source_url?: string
          status?: string
          updated_at?: string
          venue_id?: string
          verified_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "agenda_events_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "agenda_sources"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "agenda_events_venue_id_fkey"
            columns: ["venue_id"]
            isOneToOne: false
            referencedRelation: "agenda_venues"
            referencedColumns: ["id"]
          },
        ]
      }
      agenda_occurrences: {
        Row: {
          artists: string[]
          currency: string | null
          end_at: string | null
          event_id: string
          fees_included: boolean | null
          id: string
          local_date: string
          local_time: string | null
          price_max: number | null
          price_min: number | null
          sales_status: string
          seller: string | null
          source_key: string
          source_url: string
          start_at: string | null
          status: string
          ticket_check_result: string | null
          ticket_checked_at: string | null
          ticket_url: string | null
          time_zone: string
          verified_at: string
        }
        Insert: {
          artists?: string[]
          currency?: string | null
          end_at?: string | null
          event_id: string
          fees_included?: boolean | null
          id?: string
          local_date: string
          local_time?: string | null
          price_max?: number | null
          price_min?: number | null
          sales_status?: string
          seller?: string | null
          source_key: string
          source_url: string
          start_at?: string | null
          status?: string
          ticket_check_result?: string | null
          ticket_checked_at?: string | null
          ticket_url?: string | null
          time_zone: string
          verified_at: string
        }
        Update: {
          artists?: string[]
          currency?: string | null
          end_at?: string | null
          event_id?: string
          fees_included?: boolean | null
          id?: string
          local_date?: string
          local_time?: string | null
          price_max?: number | null
          price_min?: number | null
          sales_status?: string
          seller?: string | null
          source_key?: string
          source_url?: string
          start_at?: string | null
          status?: string
          ticket_check_result?: string | null
          ticket_checked_at?: string | null
          ticket_url?: string | null
          time_zone?: string
          verified_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "agenda_occurrences_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "agenda_events"
            referencedColumns: ["id"]
          },
        ]
      }
      agenda_source_pages: {
        Row: {
          id: string
          last_checked_at: string | null
          last_result: string | null
          next_check_at: string
          source_id: string
          url: string
        }
        Insert: {
          id?: string
          last_checked_at?: string | null
          last_result?: string | null
          next_check_at?: string
          source_id: string
          url: string
        }
        Update: {
          id?: string
          last_checked_at?: string | null
          last_result?: string | null
          next_check_at?: string
          source_id?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "agenda_source_pages_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "agenda_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      agenda_sources: {
        Row: {
          city_id: string | null
          enabled: boolean
          format: string
          id: string
          last_checked_at: string | null
          last_result: string | null
          name: string
          next_check_at: string
          permission_note: string | null
          url: string
          verified_at: string | null
        }
        Insert: {
          city_id?: string | null
          enabled?: boolean
          format?: string
          id?: string
          last_checked_at?: string | null
          last_result?: string | null
          name: string
          next_check_at?: string
          permission_note?: string | null
          url: string
          verified_at?: string | null
        }
        Update: {
          city_id?: string | null
          enabled?: boolean
          format?: string
          id?: string
          last_checked_at?: string | null
          last_result?: string | null
          name?: string
          next_check_at?: string
          permission_note?: string | null
          url?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agenda_sources_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "agenda_cities"
            referencedColumns: ["id"]
          },
        ]
      }
      agenda_venues: {
        Row: {
          address: string | null
          aliases: string[]
          capacity: number | null
          city_id: string
          id: string
          is_verified: boolean
          kind: string
          latitude: number | null
          longitude: number | null
          name: string
          slug: string
          verified_at: string | null
          website: string | null
        }
        Insert: {
          address?: string | null
          aliases?: string[]
          capacity?: number | null
          city_id: string
          id?: string
          is_verified?: boolean
          kind?: string
          latitude?: number | null
          longitude?: number | null
          name: string
          slug: string
          verified_at?: string | null
          website?: string | null
        }
        Update: {
          address?: string | null
          aliases?: string[]
          capacity?: number | null
          city_id?: string
          id?: string
          is_verified?: boolean
          kind?: string
          latitude?: number | null
          longitude?: number | null
          name?: string
          slug?: string
          verified_at?: string | null
          website?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "agenda_venues_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "agenda_cities"
            referencedColumns: ["id"]
          },
        ]
      }
      articles: {
        Row: {
          article_type: string
          author: string
          category_slug: string
          content: string
          cover_image_alt: string | null
          cover_image_etag: string | null
          cover_image_hash: string | null
          cover_image_url: string | null
          created_at: string
          excerpt: string
          fingerprint: string
          id: string
          is_featured: boolean
          is_published: boolean
          publication_mode: string
          published_at: string
          reading_minutes: number
          review_reason: string | null
          review_status: string
          slug: string
          source_id: string | null
          source_name: string | null
          source_type: string
          source_url: string | null
          subtitle: string | null
          tags: string[]
          title: string
          views_count: number
        }
        Insert: {
          article_type?: string
          author?: string
          category_slug: string
          content: string
          cover_image_alt?: string | null
          cover_image_etag?: string | null
          cover_image_hash?: string | null
          cover_image_url?: string | null
          created_at?: string
          excerpt: string
          fingerprint: string
          id?: string
          is_featured?: boolean
          is_published?: boolean
          publication_mode?: string
          published_at?: string
          reading_minutes?: number
          review_reason?: string | null
          review_status?: string
          slug: string
          source_id?: string | null
          source_name?: string | null
          source_type?: string
          source_url?: string | null
          subtitle?: string | null
          tags?: string[]
          title: string
          views_count?: number
        }
        Update: {
          article_type?: string
          author?: string
          category_slug?: string
          content?: string
          cover_image_alt?: string | null
          cover_image_etag?: string | null
          cover_image_hash?: string | null
          cover_image_url?: string | null
          created_at?: string
          excerpt?: string
          fingerprint?: string
          id?: string
          is_featured?: boolean
          is_published?: boolean
          publication_mode?: string
          published_at?: string
          reading_minutes?: number
          review_reason?: string | null
          review_status?: string
          slug?: string
          source_id?: string | null
          source_name?: string | null
          source_type?: string
          source_url?: string | null
          subtitle?: string | null
          tags?: string[]
          title?: string
          views_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "articles_category_slug_fkey"
            columns: ["category_slug"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "articles_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "sources"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          slug: string
          sort_order: number
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          slug: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          slug?: string
          sort_order?: number
        }
        Relationships: []
      }
      cover_assets: {
        Row: {
          alt: string
          bytes: number
          checked_at: string
          content_type: string
          credit: string
          id: string
          license: string
          license_url: string
          original_url: string
          permission: string
          share_path: string | null
          source_url: string
          storage_path: string
        }
        Insert: {
          alt: string
          bytes: number
          checked_at?: string
          content_type: string
          credit: string
          id: string
          license: string
          license_url?: string
          original_url: string
          permission: string
          share_path?: string | null
          source_url: string
          storage_path: string
        }
        Update: {
          alt?: string
          bytes?: number
          checked_at?: string
          content_type?: string
          credit?: string
          id?: string
          license?: string
          license_url?: string
          original_url?: string
          permission?: string
          share_path?: string | null
          source_url?: string
          storage_path?: string
        }
        Relationships: []
      }
      cover_jobs: {
        Row: {
          attempts: number
          entity_id: string
          id: string
          kind: string
          last_error: string | null
          next_check_at: string
          status: string
        }
        Insert: {
          attempts?: number
          entity_id: string
          id?: string
          kind: string
          last_error?: string | null
          next_check_at?: string
          status?: string
        }
        Update: {
          attempts?: number
          entity_id?: string
          id?: string
          kind?: string
          last_error?: string | null
          next_check_at?: string
          status?: string
        }
        Relationships: []
      }
      ge_agenda_cover_registry: {
        Row: {
          asset_key: string
          event_id: string | null
          event_key: string
          reserved_at: string
        }
        Insert: {
          asset_key: string
          event_id?: string | null
          event_key: string
          reserved_at?: string
        }
        Update: {
          asset_key?: string
          event_id?: string | null
          event_key?: string
          reserved_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ge_agenda_cover_registry_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: true
            referencedRelation: "ge_events"
            referencedColumns: ["id"]
          },
        ]
      }
      ge_agenda_cover_reviews: {
        Row: {
          event_id: string
          reason: string
          retry_after: string
          updated_at: string
        }
        Insert: {
          event_id: string
          reason: string
          retry_after?: string
          updated_at?: string
        }
        Update: {
          event_id?: string
          reason?: string
          retry_after?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ge_agenda_cover_reviews_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: true
            referencedRelation: "ge_events"
            referencedColumns: ["id"]
          },
        ]
      }
      ge_agenda_photos: {
        Row: {
          expires_at: string
          photo: Json | null
          subject_key: string
        }
        Insert: {
          expires_at: string
          photo?: Json | null
          subject_key: string
        }
        Update: {
          expires_at?: string
          photo?: Json | null
          subject_key?: string
        }
        Relationships: []
      }
      ge_agenda_reviews: {
        Row: {
          event: Json
          fingerprint: string
          reason: string
          retry_after: string
          source_id: string
          updated_at: string
        }
        Insert: {
          event?: Json
          fingerprint: string
          reason: string
          retry_after?: string
          source_id: string
          updated_at?: string
        }
        Update: {
          event?: Json
          fingerprint?: string
          reason?: string
          retry_after?: string
          source_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ge_agenda_reviews_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "ge_agenda_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      ge_agenda_runs: {
        Row: {
          finished_at: string | null
          id: string
          report: Json
          started_at: string
          status: string
        }
        Insert: {
          finished_at?: string | null
          id?: string
          report?: Json
          started_at?: string
          status?: string
        }
        Update: {
          finished_at?: string | null
          id?: string
          report?: Json
          started_at?: string
          status?: string
        }
        Relationships: []
      }
      ge_agenda_sources: {
        Row: {
          city: string | null
          country: string
          created_at: string
          cursor: number
          enabled: boolean
          failures: number
          format: string
          id: string
          last_candidates: number
          last_checked_at: string | null
          last_error: string | null
          last_success_at: string | null
          lease_id: string | null
          lease_until: string | null
          name: string
          next_check_at: string
          pending_urls: Json
          timezone: string
          url: string
          venue: string | null
        }
        Insert: {
          city?: string | null
          country: string
          created_at?: string
          cursor?: number
          enabled?: boolean
          failures?: number
          format?: string
          id?: string
          last_candidates?: number
          last_checked_at?: string | null
          last_error?: string | null
          last_success_at?: string | null
          lease_id?: string | null
          lease_until?: string | null
          name: string
          next_check_at?: string
          pending_urls?: Json
          timezone: string
          url: string
          venue?: string | null
        }
        Update: {
          city?: string | null
          country?: string
          created_at?: string
          cursor?: number
          enabled?: boolean
          failures?: number
          format?: string
          id?: string
          last_candidates?: number
          last_checked_at?: string | null
          last_error?: string | null
          last_success_at?: string | null
          lease_id?: string | null
          lease_until?: string | null
          name?: string
          next_check_at?: string
          pending_urls?: Json
          timezone?: string
          url?: string
          venue?: string | null
        }
        Relationships: []
      }
      ge_agenda_venues: {
        Row: {
          city: string
          country: string
          country_name: string
          discovery_attempts: number
          discovery_checked_at: string | null
          discovery_error: string | null
          discovery_evidence_url: string | null
          discovery_lease_id: string | null
          discovery_lease_until: string | null
          discovery_next_at: string
          discovery_source_id: string | null
          discovery_state: string
          discovery_website: string | null
          id: string
          name: string
          source_url: string | null
          status: string
          timezone: string
          venue_key: string
          verified_at: string | null
          verified_city: string | null
        }
        Insert: {
          city: string
          country: string
          country_name: string
          discovery_attempts?: number
          discovery_checked_at?: string | null
          discovery_error?: string | null
          discovery_evidence_url?: string | null
          discovery_lease_id?: string | null
          discovery_lease_until?: string | null
          discovery_next_at?: string
          discovery_source_id?: string | null
          discovery_state?: string
          discovery_website?: string | null
          id?: string
          name: string
          source_url?: string | null
          status?: string
          timezone: string
          venue_key: string
          verified_at?: string | null
          verified_city?: string | null
        }
        Update: {
          city?: string
          country?: string
          country_name?: string
          discovery_attempts?: number
          discovery_checked_at?: string | null
          discovery_error?: string | null
          discovery_evidence_url?: string | null
          discovery_lease_id?: string | null
          discovery_lease_until?: string | null
          discovery_next_at?: string
          discovery_source_id?: string | null
          discovery_state?: string
          discovery_website?: string | null
          id?: string
          name?: string
          source_url?: string | null
          status?: string
          timezone?: string
          venue_key?: string
          verified_at?: string | null
          verified_city?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ge_agenda_venues_discovery_source_id_fkey"
            columns: ["discovery_source_id"]
            isOneToOne: false
            referencedRelation: "ge_agenda_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      ge_articles: {
        Row: {
          body: Json
          category_id: string | null
          created_at: string
          id: string
          image_url: string | null
          impact: number
          is_headline: boolean
          lead: string | null
          published_at: string | null
          slug: string
          source_name: string | null
          source_url: string | null
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          body?: Json
          category_id?: string | null
          created_at?: string
          id?: string
          image_url?: string | null
          impact?: number
          is_headline?: boolean
          lead?: string | null
          published_at?: string | null
          slug: string
          source_name?: string | null
          source_url?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          body?: Json
          category_id?: string | null
          created_at?: string
          id?: string
          image_url?: string | null
          impact?: number
          is_headline?: boolean
          lead?: string | null
          published_at?: string | null
          slug?: string
          source_name?: string | null
          source_url?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ge_articles_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "ge_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      ge_categories: {
        Row: {
          color: string | null
          created_at: string
          icon: string | null
          id: string
          name: string
          slug: string
          sort_order: number | null
        }
        Insert: {
          color?: string | null
          created_at?: string
          icon?: string | null
          id?: string
          name: string
          slug: string
          sort_order?: number | null
        }
        Update: {
          color?: string | null
          created_at?: string
          icon?: string | null
          id?: string
          name?: string
          slug?: string
          sort_order?: number | null
        }
        Relationships: []
      }
      ge_config: {
        Row: {
          key: string
          updated_at: string
          value: string
        }
        Insert: {
          key: string
          updated_at?: string
          value: string
        }
        Update: {
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      ge_events: {
        Row: {
          agenda_date_precision: string | null
          agenda_fingerprint: string | null
          agenda_image_caption: string | null
          agenda_image_credit: string | null
          agenda_image_license: string | null
          agenda_image_source: string | null
          agenda_source_id: string | null
          agenda_starts_on: string | null
          agenda_status: string | null
          agenda_timezone: string | null
          agenda_visible_until: string | null
          category: string | null
          city: string | null
          country: string | null
          created_at: string
          description: string | null
          ends_at: string | null
          id: string
          image_url: string | null
          is_featured: boolean
          keywords: string[] | null
          slug: string
          source_name: string | null
          source_url: string | null
          starts_at: string | null
          ticket_url: string | null
          title: string
          venue: string | null
        }
        Insert: {
          agenda_date_precision?: string | null
          agenda_fingerprint?: string | null
          agenda_image_caption?: string | null
          agenda_image_credit?: string | null
          agenda_image_license?: string | null
          agenda_image_source?: string | null
          agenda_source_id?: string | null
          agenda_starts_on?: string | null
          agenda_status?: string | null
          agenda_timezone?: string | null
          agenda_visible_until?: string | null
          category?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          description?: string | null
          ends_at?: string | null
          id?: string
          image_url?: string | null
          is_featured?: boolean
          keywords?: string[] | null
          slug: string
          source_name?: string | null
          source_url?: string | null
          starts_at?: string | null
          ticket_url?: string | null
          title: string
          venue?: string | null
        }
        Update: {
          agenda_date_precision?: string | null
          agenda_fingerprint?: string | null
          agenda_image_caption?: string | null
          agenda_image_credit?: string | null
          agenda_image_license?: string | null
          agenda_image_source?: string | null
          agenda_source_id?: string | null
          agenda_starts_on?: string | null
          agenda_status?: string | null
          agenda_timezone?: string | null
          agenda_visible_until?: string | null
          category?: string | null
          city?: string | null
          country?: string | null
          created_at?: string
          description?: string | null
          ends_at?: string | null
          id?: string
          image_url?: string | null
          is_featured?: boolean
          keywords?: string[] | null
          slug?: string
          source_name?: string | null
          source_url?: string | null
          starts_at?: string | null
          ticket_url?: string | null
          title?: string
          venue?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ge_events_agenda_source_id_fkey"
            columns: ["agenda_source_id"]
            isOneToOne: false
            referencedRelation: "ge_agenda_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      ge_feeds: {
        Row: {
          active: boolean
          category_id: string | null
          country: string | null
          created_at: string
          id: string
          last_error: string | null
          last_fetched_at: string | null
          name: string
          url: string
        }
        Insert: {
          active?: boolean
          category_id?: string | null
          country?: string | null
          created_at?: string
          id?: string
          last_error?: string | null
          last_fetched_at?: string | null
          name: string
          url: string
        }
        Update: {
          active?: boolean
          category_id?: string | null
          country?: string | null
          created_at?: string
          id?: string
          last_error?: string | null
          last_fetched_at?: string | null
          name?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "ge_feeds_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "ge_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      ge_ingest_runs: {
        Row: {
          errors: string[] | null
          generated: number
          id: string
          items_seen: number
          ran_at: string
          skipped_dupes: number
          skipped_no_body: number
          skipped_no_image: number
          skipped_old: number
          target: number
        }
        Insert: {
          errors?: string[] | null
          generated?: number
          id?: string
          items_seen?: number
          ran_at?: string
          skipped_dupes?: number
          skipped_no_body?: number
          skipped_no_image?: number
          skipped_old?: number
          target?: number
        }
        Update: {
          errors?: string[] | null
          generated?: number
          id?: string
          items_seen?: number
          ran_at?: string
          skipped_dupes?: number
          skipped_no_body?: number
          skipped_no_image?: number
          skipped_old?: number
          target?: number
        }
        Relationships: []
      }
      ge_instagram_control: {
        Row: {
          id: boolean
          last_error: string | null
          last_finished_at: string | null
          last_started_at: string | null
          lease_id: string | null
          lease_until: string | null
          next_due_at: string
        }
        Insert: {
          id?: boolean
          last_error?: string | null
          last_finished_at?: string | null
          last_started_at?: string | null
          lease_id?: string | null
          lease_until?: string | null
          next_due_at?: string
        }
        Update: {
          id?: boolean
          last_error?: string | null
          last_finished_at?: string | null
          last_started_at?: string | null
          lease_id?: string | null
          lease_until?: string | null
          next_due_at?: string
        }
        Relationships: []
      }
      ge_instagram_jobs: {
        Row: {
          account_username: string
          article_id: string | null
          article_snapshot: Json
          asset_feed: string | null
          asset_story: string | null
          caption: string
          created_at: string
          feed_state: Json
          id: string
          last_error: string | null
          status: string
          story_state: Json
          updated_at: string
        }
        Insert: {
          account_username: string
          article_id?: string | null
          article_snapshot: Json
          asset_feed?: string | null
          asset_story?: string | null
          caption: string
          created_at?: string
          feed_state?: Json
          id?: string
          last_error?: string | null
          status?: string
          story_state?: Json
          updated_at?: string
        }
        Update: {
          account_username?: string
          article_id?: string | null
          article_snapshot?: Json
          asset_feed?: string | null
          asset_story?: string | null
          caption?: string
          created_at?: string
          feed_state?: Json
          id?: string
          last_error?: string | null
          status?: string
          story_state?: Json
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ge_instagram_jobs_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "ge_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      ge_magazines: {
        Row: {
          created_at: string
          edition: number
          id: string
          pages: Json
          period_end: string
          period_start: string
        }
        Insert: {
          created_at?: string
          edition: number
          id?: string
          pages: Json
          period_end: string
          period_start: string
        }
        Update: {
          created_at?: string
          edition?: number
          id?: string
          pages?: Json
          period_end?: string
          period_start?: string
        }
        Relationships: []
      }
      ge_model_applications: {
        Row: {
          birth_date: string | null
          city: string
          consented_at: string
          country: string | null
          created_at: string
          email: string
          height_cm: number
          id: string
          instagram: string | null
          name: string
          photos: string[]
          size: string
          specialties: string[]
          specialty_other: string | null
          status: string
          video: string | null
          whatsapp: string | null
        }
        Insert: {
          birth_date?: string | null
          city: string
          consented_at: string
          country?: string | null
          created_at?: string
          email: string
          height_cm: number
          id?: string
          instagram?: string | null
          name: string
          photos: string[]
          size: string
          specialties?: string[]
          specialty_other?: string | null
          status?: string
          video?: string | null
          whatsapp?: string | null
        }
        Update: {
          birth_date?: string | null
          city?: string
          consented_at?: string
          country?: string | null
          created_at?: string
          email?: string
          height_cm?: number
          id?: string
          instagram?: string | null
          name?: string
          photos?: string[]
          size?: string
          specialties?: string[]
          specialty_other?: string | null
          status?: string
          video?: string | null
          whatsapp?: string | null
        }
        Relationships: []
      }
      ge_model_submission_limits: {
        Row: {
          contact_hash: string
          day: string
        }
        Insert: {
          contact_hash: string
          day?: string
        }
        Update: {
          contact_hash?: string
          day?: string
        }
        Relationships: []
      }
      ge_model_video_upload_limits: {
        Row: {
          attempt: number
          contact_hash: string
          day: string
        }
        Insert: {
          attempt: number
          contact_hash: string
          day?: string
        }
        Update: {
          attempt?: number
          contact_hash?: string
          day?: string
        }
        Relationships: []
      }
      ge_publication_slots: {
        Row: {
          article_id: string
          published_at: string
        }
        Insert: {
          article_id: string
          published_at?: string
        }
        Update: {
          article_id?: string
          published_at?: string
        }
        Relationships: []
      }
      github_news_receipts: {
        Row: {
          attempts: number
          batch_id: string | null
          blob_sha: string
          commit_sha: string
          error: string | null
          file_path: string
          id: string
          lease_token: string | null
          lease_until: string | null
          received_at: string
          results: Json
          status: string
          updated_at: string
        }
        Insert: {
          attempts?: number
          batch_id?: string | null
          blob_sha: string
          commit_sha: string
          error?: string | null
          file_path: string
          id?: string
          lease_token?: string | null
          lease_until?: string | null
          received_at?: string
          results?: Json
          status?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          batch_id?: string | null
          blob_sha?: string
          commit_sha?: string
          error?: string | null
          file_path?: string
          id?: string
          lease_token?: string | null
          lease_until?: string | null
          received_at?: string
          results?: Json
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      ingestion_logs: {
        Row: {
          error_message: string | null
          finished_at: string | null
          id: string
          items_fetched: number
          items_inserted: number
          items_skipped: number
          started_at: string
          status: string
        }
        Insert: {
          error_message?: string | null
          finished_at?: string | null
          id?: string
          items_fetched?: number
          items_inserted?: number
          items_skipped?: number
          started_at?: string
          status?: string
        }
        Update: {
          error_message?: string | null
          finished_at?: string | null
          id?: string
          items_fetched?: number
          items_inserted?: number
          items_skipped?: number
          started_at?: string
          status?: string
        }
        Relationships: []
      }
      instagram_posts: {
        Row: {
          art_direction: Json
          article_id: string | null
          article_slug: string | null
          caption: string
          created_at: string
          design: Json
          error_message: string | null
          hashtags: string[]
          id: string
          image_url: string
          instagram_media_id: string | null
          rendered_image_url: string | null
          scheduled_at: string | null
          scheduled_date: string | null
          slot: string | null
          source_title: string
          status: string
          updated_at: string
        }
        Insert: {
          art_direction?: Json
          article_id?: string | null
          article_slug?: string | null
          caption?: string
          created_at?: string
          design?: Json
          error_message?: string | null
          hashtags?: string[]
          id?: string
          image_url: string
          instagram_media_id?: string | null
          rendered_image_url?: string | null
          scheduled_at?: string | null
          scheduled_date?: string | null
          slot?: string | null
          source_title: string
          status?: string
          updated_at?: string
        }
        Update: {
          art_direction?: Json
          article_id?: string | null
          article_slug?: string | null
          caption?: string
          created_at?: string
          design?: Json
          error_message?: string | null
          hashtags?: string[]
          id?: string
          image_url?: string
          instagram_media_id?: string | null
          rendered_image_url?: string | null
          scheduled_at?: string | null
          scheduled_date?: string | null
          slot?: string | null
          source_title?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "instagram_posts_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
        ]
      }
      instagram_settings: {
        Row: {
          auto_publish: boolean
          id: boolean
          updated_at: string
        }
        Insert: {
          auto_publish?: boolean
          id?: boolean
          updated_at?: string
        }
        Update: {
          auto_publish?: boolean
          id?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      instagram_token: {
        Row: {
          access_token: string
          expires_at: string | null
          id: boolean
          refreshed_at: string
        }
        Insert: {
          access_token: string
          expires_at?: string | null
          id?: boolean
          refreshed_at?: string
        }
        Update: {
          access_token?: string
          expires_at?: string | null
          id?: boolean
          refreshed_at?: string
        }
        Relationships: []
      }
      magazine_editions: {
        Row: {
          cover_article_slug: string | null
          cover_headline: string | null
          cover_image_url: string | null
          cover_theme: string | null
          created_at: string
          created_by: string | null
          edition_number: number
          excluded_slugs: string[]
          id: string
          publish_date: string
          range_end: string
          range_start: string
          slug: string
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          cover_article_slug?: string | null
          cover_headline?: string | null
          cover_image_url?: string | null
          cover_theme?: string | null
          created_at?: string
          created_by?: string | null
          edition_number: number
          excluded_slugs?: string[]
          id?: string
          publish_date: string
          range_end: string
          range_start: string
          slug: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          cover_article_slug?: string | null
          cover_headline?: string | null
          cover_image_url?: string | null
          cover_theme?: string | null
          created_at?: string
          created_by?: string | null
          edition_number?: number
          excluded_slugs?: string[]
          id?: string
          publish_date?: string
          range_end?: string
          range_start?: string
          slug?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      magazine_job_runs: {
        Row: {
          created_at: string
          details: Json
          edition_id: string | null
          edition_slug: string | null
          id: string
          job_name: string
          message: string
          status: string
        }
        Insert: {
          created_at?: string
          details?: Json
          edition_id?: string | null
          edition_slug?: string | null
          id?: string
          job_name?: string
          message?: string
          status: string
        }
        Update: {
          created_at?: string
          details?: Json
          edition_id?: string | null
          edition_slug?: string | null
          id?: string
          job_name?: string
          message?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "magazine_job_runs_edition_id_fkey"
            columns: ["edition_id"]
            isOneToOne: false
            referencedRelation: "magazine_editions"
            referencedColumns: ["id"]
          },
        ]
      }
      newsletter_campaigns: {
        Row: {
          article_slugs: string[]
          created_at: string
          error: string | null
          html: string
          id: string
          recipients: number
          sent_at: string | null
          status: string
          subject: string
        }
        Insert: {
          article_slugs?: string[]
          created_at?: string
          error?: string | null
          html: string
          id?: string
          recipients?: number
          sent_at?: string | null
          status?: string
          subject: string
        }
        Update: {
          article_slugs?: string[]
          created_at?: string
          error?: string | null
          html?: string
          id?: string
          recipients?: number
          sent_at?: string | null
          status?: string
          subject?: string
        }
        Relationships: []
      }
      newsletter_subscribers: {
        Row: {
          confirm_token: string
          confirmed_at: string | null
          created_at: string
          email: string
          id: string
          source: string | null
          status: string
          unsubscribe_token: string
          unsubscribed_at: string | null
          updated_at: string
        }
        Insert: {
          confirm_token?: string
          confirmed_at?: string | null
          created_at?: string
          email: string
          id?: string
          source?: string | null
          status?: string
          unsubscribe_token?: string
          unsubscribed_at?: string | null
          updated_at?: string
        }
        Update: {
          confirm_token?: string
          confirmed_at?: string | null
          created_at?: string
          email?: string
          id?: string
          source?: string | null
          status?: string
          unsubscribe_token?: string
          unsubscribed_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      personalities: {
        Row: {
          age: number | null
          bio_paragraphs: Json
          cover_image_url: string
          created_at: string
          gallery_image_urls: Json
          id: string
          instagram_handle: string | null
          is_published: boolean
          name: string
          origin: string | null
          published_at: string
          quote: string | null
          short_bio: string | null
          slug: string
          sort_order: number
          subtitle: string | null
          title: string | null
          updated_at: string
        }
        Insert: {
          age?: number | null
          bio_paragraphs?: Json
          cover_image_url: string
          created_at?: string
          gallery_image_urls?: Json
          id?: string
          instagram_handle?: string | null
          is_published?: boolean
          name: string
          origin?: string | null
          published_at?: string
          quote?: string | null
          short_bio?: string | null
          slug: string
          sort_order?: number
          subtitle?: string | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          age?: number | null
          bio_paragraphs?: Json
          cover_image_url?: string
          created_at?: string
          gallery_image_urls?: Json
          id?: string
          instagram_handle?: string | null
          is_published?: boolean
          name?: string
          origin?: string | null
          published_at?: string
          quote?: string | null
          short_bio?: string | null
          slug?: string
          sort_order?: number
          subtitle?: string | null
          title?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      sources: {
        Row: {
          category_slug: string
          created_at: string
          id: string
          is_active: boolean
          last_fetched_at: string | null
          name: string
          rss_url: string
        }
        Insert: {
          category_slug: string
          created_at?: string
          id?: string
          is_active?: boolean
          last_fetched_at?: string | null
          name: string
          rss_url: string
        }
        Update: {
          category_slug?: string
          created_at?: string
          id?: string
          is_active?: boolean
          last_fetched_at?: string | null
          name?: string
          rss_url?: string
        }
        Relationships: []
      }
      talent_applications: {
        Row: {
          admin_notes: string | null
          availability: string[]
          book_url: string | null
          category: Database["public"]["Enums"]["talent_category"]
          city: string
          consent_accepted: boolean
          created_at: string
          cv_url: string | null
          email: string
          experience: string | null
          facebook: string | null
          full_name: string
          id: string
          instagram: string
          languages: string | null
          phone: string | null
          photo_urls: string[]
          state: string
          status: Database["public"]["Enums"]["talent_status"]
          tiktok: string | null
          updated_at: string
          website: string | null
          youtube: string | null
        }
        Insert: {
          admin_notes?: string | null
          availability?: string[]
          book_url?: string | null
          category: Database["public"]["Enums"]["talent_category"]
          city: string
          consent_accepted?: boolean
          created_at?: string
          cv_url?: string | null
          email: string
          experience?: string | null
          facebook?: string | null
          full_name: string
          id?: string
          instagram: string
          languages?: string | null
          phone?: string | null
          photo_urls?: string[]
          state: string
          status?: Database["public"]["Enums"]["talent_status"]
          tiktok?: string | null
          updated_at?: string
          website?: string | null
          youtube?: string | null
        }
        Update: {
          admin_notes?: string | null
          availability?: string[]
          book_url?: string | null
          category?: Database["public"]["Enums"]["talent_category"]
          city?: string
          consent_accepted?: boolean
          created_at?: string
          cv_url?: string | null
          email?: string
          experience?: string | null
          facebook?: string | null
          full_name?: string
          id?: string
          instagram?: string
          languages?: string | null
          phone?: string | null
          photo_urls?: string[]
          state?: string
          status?: Database["public"]["Enums"]["talent_status"]
          tiktok?: string | null
          updated_at?: string
          website?: string | null
          youtube?: string | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      agenda_coverage: { Args: never; Returns: Json[] }
      agenda_save_event: { Args: { payload: Json }; Returns: string }
      agenda_search_events: { Args: { filters?: Json }; Returns: Json[] }
      claim_cover_jobs: {
        Args: { batch_size?: number }
        Returns: {
          attempts: number
          entity_id: string
          id: string
          kind: string
          last_error: string | null
          next_check_at: string
          status: string
        }[]
        SetofOptions: {
          from: "*"
          to: "cover_jobs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_github_news_receipt: {
        Args: {
          p_blob: string
          p_commit: string
          p_path: string
          p_token: string
        }
        Returns: string
      }
      cover_is_published: { Args: { asset_id: string }; Returns: boolean }
      ge_agenda_cover_repair_queue: {
        Args: { p_limit?: number }
        Returns: {
          agenda_date_precision: string | null
          agenda_fingerprint: string | null
          agenda_image_caption: string | null
          agenda_image_credit: string | null
          agenda_image_license: string | null
          agenda_image_source: string | null
          agenda_source_id: string | null
          agenda_starts_on: string | null
          agenda_status: string | null
          agenda_timezone: string | null
          agenda_visible_until: string | null
          category: string | null
          city: string | null
          country: string | null
          created_at: string
          description: string | null
          ends_at: string | null
          id: string
          image_url: string | null
          is_featured: boolean
          keywords: string[] | null
          slug: string
          source_name: string | null
          source_url: string | null
          starts_at: string | null
          ticket_url: string | null
          title: string
          venue: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "ge_events"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      ge_agenda_coverage_status: { Args: never; Returns: Json }
      ge_agenda_image_key: { Args: { raw: string }; Returns: string }
      ge_agenda_schedule_status: { Args: never; Returns: Json }
      ge_agenda_url_decode: { Args: { raw: string }; Returns: string }
      ge_claim_agenda_sources: {
        Args: { p_limit?: number; p_run_id: string }
        Returns: {
          city: string | null
          country: string
          created_at: string
          cursor: number
          enabled: boolean
          failures: number
          format: string
          id: string
          last_candidates: number
          last_checked_at: string | null
          last_error: string | null
          last_success_at: string | null
          lease_id: string | null
          lease_until: string | null
          name: string
          next_check_at: string
          pending_urls: Json
          timezone: string
          url: string
          venue: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "ge_agenda_sources"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      ge_claim_agenda_venues: {
        Args: { p_limit?: number; p_run_id: string }
        Returns: {
          city: string
          country: string
          country_name: string
          discovery_attempts: number
          discovery_checked_at: string | null
          discovery_error: string | null
          discovery_evidence_url: string | null
          discovery_lease_id: string | null
          discovery_lease_until: string | null
          discovery_next_at: string
          discovery_source_id: string | null
          discovery_state: string
          discovery_website: string | null
          id: string
          name: string
          source_url: string | null
          status: string
          timezone: string
          venue_key: string
          verified_at: string | null
          verified_city: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "ge_agenda_venues"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      ge_claim_instagram_edition: {
        Args: { p_run_id: string }
        Returns: boolean
      }
      ge_claim_model_application: {
        Args: { contact_hash: string }
        Returns: boolean
      }
      ge_claim_model_video_upload: {
        Args: { contact_hash: string }
        Returns: boolean
      }
      ge_instagram_schedule_status: { Args: never; Returns: Json }
      ge_news_daily_limit: { Args: { p_at?: string }; Returns: number }
      ge_reserve_agenda_photo: {
        Args: { p_event_id?: string; p_event_key: string; p_image_url: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
      talent_category:
        | "reina_belleza"
        | "modelo"
        | "conductora"
        | "edecan"
        | "influencer"
        | "creadora_contenido"
        | "actriz"
        | "presentadora"
        | "empresaria"
        | "otra"
      talent_status:
        | "nuevo"
        | "en_revision"
        | "aprobado"
        | "vinculado"
        | "no_seleccionado"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "moderator", "user"],
      talent_category: [
        "reina_belleza",
        "modelo",
        "conductora",
        "edecan",
        "influencer",
        "creadora_contenido",
        "actriz",
        "presentadora",
        "empresaria",
        "otra",
      ],
      talent_status: [
        "nuevo",
        "en_revision",
        "aprobado",
        "vinculado",
        "no_seleccionado",
      ],
    },
  },
} as const
