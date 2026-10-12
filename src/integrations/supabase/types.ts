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
