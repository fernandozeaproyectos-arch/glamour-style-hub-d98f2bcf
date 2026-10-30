-- ============================================================
-- GLAMOUR & ESTILO 2.0 — Esquema nuevo (reemplazo total autorizado).
-- Ruta aditiva: las tablas 2.0 usan prefijo ge_ y las tablas
-- antiguas se conservan intactas, marcadas como obsoletas.
-- Respaldo completo verificado antes de este cambio.
-- ============================================================

CREATE TABLE public.ge_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  color text DEFAULT '#d4af37',
  icon text,
  sort_order integer DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.ge_articles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  lead text,
  body jsonb NOT NULL DEFAULT '[]'::jsonb,
  category_id uuid REFERENCES public.ge_categories(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('draft','published','archived')),
  is_headline boolean NOT NULL DEFAULT false,
  impact integer NOT NULL DEFAULT 3,
  source_name text,
  source_url text UNIQUE,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  image_url text
);
CREATE INDEX ge_articles_published_idx ON public.ge_articles (status, published_at DESC);
CREATE INDEX ge_articles_category_idx ON public.ge_articles (category_id, published_at DESC);

CREATE TABLE public.ge_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  description text,
  starts_at timestamptz,
  ends_at timestamptz,
  country text,
  city text,
  venue text,
  category text,
  ticket_url text,
  source_name text,
  source_url text UNIQUE,
  is_featured boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  keywords text[] DEFAULT '{}'::text[],
  image_url text
);
CREATE INDEX ge_events_starts_idx ON public.ge_events (starts_at);

CREATE TABLE public.ge_feeds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  url text NOT NULL UNIQUE,
  category_id uuid REFERENCES public.ge_categories(id) ON DELETE SET NULL,
  country text,
  active boolean NOT NULL DEFAULT true,
  last_fetched_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.ge_ingest_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ran_at timestamptz NOT NULL DEFAULT now(),
  items_seen integer NOT NULL DEFAULT 0,
  generated integer NOT NULL DEFAULT 0,
  skipped_dupes integer NOT NULL DEFAULT 0,
  skipped_old integer NOT NULL DEFAULT 0,
  errors text[],
  target integer NOT NULL DEFAULT 50,
  skipped_no_image integer NOT NULL DEFAULT 0,
  skipped_no_body integer NOT NULL DEFAULT 0
);

CREATE TABLE public.ge_magazines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  edition integer NOT NULL,
  period_start date NOT NULL,
  period_end date NOT NULL,
  pages jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ge_magazines_edition_idx ON public.ge_magazines (edition DESC);

-- Permisos Data API (obligatorios en public)
GRANT SELECT ON public.ge_articles TO anon;
GRANT SELECT ON public.ge_categories TO anon;
GRANT SELECT ON public.ge_events TO anon;
GRANT SELECT ON public.ge_feeds TO anon;
GRANT SELECT ON public.ge_magazines TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ge_articles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ge_categories TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ge_events TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ge_feeds TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ge_magazines TO authenticated;
GRANT SELECT, INSERT ON public.ge_ingest_runs TO authenticated;
GRANT ALL ON public.ge_articles TO service_role;
GRANT ALL ON public.ge_categories TO service_role;
GRANT ALL ON public.ge_events TO service_role;
GRANT ALL ON public.ge_feeds TO service_role;
GRANT ALL ON public.ge_ingest_runs TO service_role;
GRANT ALL ON public.ge_magazines TO service_role;

-- RLS: lectura pública; escrituras solo vía service_role
ALTER TABLE public.ge_articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ge_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ge_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ge_feeds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ge_ingest_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ge_magazines ENABLE ROW LEVEL SECURITY;

CREATE POLICY "public read ge_articles" ON public.ge_articles FOR SELECT USING (status = 'published');
CREATE POLICY "public read ge_categories" ON public.ge_categories FOR SELECT USING (true);
CREATE POLICY "public read ge_events" ON public.ge_events FOR SELECT USING (true);
CREATE POLICY "public read ge_feeds" ON public.ge_feeds FOR SELECT USING (true);
CREATE POLICY "public read ge_magazines" ON public.ge_magazines FOR SELECT USING (true);

-- Tablas antiguas conservadas pero fuera de uso
COMMENT ON TABLE public.articles IS 'DEPRECATED: reemplazada por public.ge_articles en la versión 2.0 (2026-10-30). Sin uso.';
COMMENT ON TABLE public.categories IS 'DEPRECATED: reemplazada por public.ge_categories en la versión 2.0 (2026-10-30). Sin uso.';
COMMENT ON TABLE public.agenda_events IS 'DEPRECATED: reemplazada por public.ge_events en la versión 2.0 (2026-10-30). Sin uso.';
COMMENT ON TABLE public.agenda_venues IS 'DEPRECATED: versión 2.0 (2026-10-30). Sin uso.';
COMMENT ON TABLE public.agenda_sources IS 'DEPRECATED: versión 2.0 (2026-10-30). Sin uso.';
COMMENT ON TABLE public.agenda_cities IS 'DEPRECATED: versión 2.0 (2026-10-30). Sin uso.';
COMMENT ON TABLE public.agenda_occurrences IS 'DEPRECATED: versión 2.0 (2026-10-30). Sin uso.';
COMMENT ON TABLE public.agenda_source_pages IS 'DEPRECATED: versión 2.0 (2026-10-30). Sin uso.';
COMMENT ON TABLE public.agenda_checks IS 'DEPRECATED: versión 2.0 (2026-10-30). Sin uso.';
COMMENT ON TABLE public.agenda_changes IS 'DEPRECATED: versión 2.0 (2026-10-30). Sin uso.';
COMMENT ON TABLE public.instagram_posts IS 'DEPRECATED: automatización de Instagram detenida en la versión 2.0 (2026-10-30). Sin uso.';
COMMENT ON TABLE public.instagram_settings IS 'DEPRECATED: versión 2.0 (2026-10-30). Sin uso.';
COMMENT ON TABLE public.instagram_token IS 'DEPRECATED: versión 2.0 (2026-10-30). Sin uso.';
COMMENT ON TABLE public.cover_assets IS 'DEPRECATED: versión 2.0 (2026-10-30). Sin uso.';
COMMENT ON TABLE public.cover_jobs IS 'DEPRECATED: versión 2.0 (2026-10-30). Sin uso.';
COMMENT ON TABLE public.github_news_receipts IS 'DEPRECATED: versión 2.0 (2026-10-30). Sin uso.';
COMMENT ON TABLE public.sources IS 'DEPRECATED: reemplazada por public.ge_feeds en la versión 2.0 (2026-10-30). Sin uso.';
COMMENT ON TABLE public.ingestion_logs IS 'DEPRECATED: reemplazada por public.ge_ingest_runs en la versión 2.0 (2026-10-30). Sin uso.';
COMMENT ON TABLE public.magazine_editions IS 'DEPRECATED: reemplazada por public.ge_magazines en la versión 2.0 (2026-10-30). Sin uso.';
COMMENT ON TABLE public.magazine_job_runs IS 'DEPRECATED: versión 2.0 (2026-10-30). Sin uso.';
COMMENT ON TABLE public.personalities IS 'DEPRECATED: versión 2.0 (2026-10-30). Sin uso.';