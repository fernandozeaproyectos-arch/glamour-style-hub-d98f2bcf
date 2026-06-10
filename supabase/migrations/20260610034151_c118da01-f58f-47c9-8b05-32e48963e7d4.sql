
-- Categorías
CREATE TABLE public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  name text NOT NULL,
  description text,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.categories TO anon, authenticated;
GRANT ALL ON public.categories TO service_role;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Categories are public" ON public.categories FOR SELECT TO anon, authenticated USING (true);

-- Fuentes RSS
CREATE TABLE public.sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  rss_url text UNIQUE NOT NULL,
  category_slug text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  last_fetched_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.sources TO anon, authenticated;
GRANT ALL ON public.sources TO service_role;
ALTER TABLE public.sources ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Active sources are public" ON public.sources FOR SELECT TO anon, authenticated USING (is_active = true);

-- Artículos
CREATE TABLE public.articles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  title text NOT NULL,
  subtitle text,
  excerpt text NOT NULL,
  content text NOT NULL,
  cover_image_url text NOT NULL,
  cover_image_alt text,
  category_slug text NOT NULL REFERENCES public.categories(slug) ON DELETE RESTRICT,
  source_id uuid REFERENCES public.sources(id) ON DELETE SET NULL,
  source_name text,
  source_url text,
  author text NOT NULL DEFAULT 'Redacción Glamour & Estilo',
  tags text[] NOT NULL DEFAULT '{}',
  reading_minutes int NOT NULL DEFAULT 3,
  is_featured boolean NOT NULL DEFAULT false,
  is_published boolean NOT NULL DEFAULT true,
  views_count int NOT NULL DEFAULT 0,
  published_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  fingerprint text UNIQUE NOT NULL
);
CREATE INDEX articles_published_idx ON public.articles (is_published, published_at DESC);
CREATE INDEX articles_category_idx ON public.articles (category_slug, published_at DESC);
CREATE INDEX articles_featured_idx ON public.articles (is_featured, published_at DESC);
GRANT SELECT ON public.articles TO anon, authenticated;
GRANT ALL ON public.articles TO service_role;
ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Published articles are public" ON public.articles FOR SELECT TO anon, authenticated USING (is_published = true);

-- Logs de ingesta
CREATE TABLE public.ingestion_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  status text NOT NULL DEFAULT 'running',
  items_fetched int NOT NULL DEFAULT 0,
  items_inserted int NOT NULL DEFAULT 0,
  items_skipped int NOT NULL DEFAULT 0,
  error_message text
);
GRANT ALL ON public.ingestion_logs TO service_role;
ALTER TABLE public.ingestion_logs ENABLE ROW LEVEL SECURITY;

-- Seed: categorías
INSERT INTO public.categories (slug, name, description, sort_order) VALUES
  ('moda', 'Moda', 'Las últimas tendencias, pasarelas y estilo de calle', 1),
  ('belleza', 'Belleza', 'Skincare, maquillaje, peinados y bienestar', 2),
  ('celebridades', 'Celebridades', 'Vidas, romances y looks de las estrellas', 3),
  ('glamour', 'Glamour', 'Alfombras rojas, eventos y lujo', 4),
  ('turismo', 'Turismo', 'Destinos de ensueño y viajes de lujo', 5);

-- Seed: fuentes RSS
INSERT INTO public.sources (name, rss_url, category_slug) VALUES
  ('Vogue', 'https://www.vogue.com/feed/rss', 'moda'),
  ('Vogue Belleza', 'https://www.vogue.com/feed/beauty/rss', 'belleza'),
  ('Harper''s Bazaar', 'https://www.harpersbazaar.com/rss/all.xml/', 'moda'),
  ('Elle', 'https://www.elle.com/rss/all.xml/', 'moda'),
  ('People Style', 'https://people.com/style/feed/', 'celebridades'),
  ('Glamour', 'https://www.glamour.com/feed/rss', 'glamour'),
  ('Condé Nast Traveler', 'https://www.cntraveler.com/feed/rss', 'turismo'),
  ('Hola', 'https://www.hola.com/rss/celebridades.xml', 'celebridades');

-- Personalidades
CREATE TABLE public.personalities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  title TEXT,
  subtitle TEXT,
  age INTEGER,
  origin TEXT,
  short_bio TEXT,
  bio_paragraphs JSONB NOT NULL DEFAULT '[]'::jsonb,
  quote TEXT,
  cover_image_url TEXT NOT NULL,
  gallery_image_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
  instagram_handle TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT true,
  published_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.personalities TO anon, authenticated;
GRANT ALL ON public.personalities TO service_role;
ALTER TABLE public.personalities ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Published personalities are public"
  ON public.personalities FOR SELECT TO anon, authenticated
  USING (is_published = true);

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_personalities_updated_at
  BEFORE UPDATE ON public.personalities
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX personalities_pub_idx ON public.personalities (is_published, sort_order, published_at DESC);
