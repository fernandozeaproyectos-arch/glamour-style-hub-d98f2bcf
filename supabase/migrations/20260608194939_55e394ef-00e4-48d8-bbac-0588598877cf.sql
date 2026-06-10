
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
  ON public.personalities FOR SELECT
  TO anon, authenticated
  USING (is_published = true);

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_personalities_updated_at
  BEFORE UPDATE ON public.personalities
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX personalities_pub_idx ON public.personalities (is_published, sort_order, published_at DESC);
