ALTER TABLE public.articles
  ADD COLUMN IF NOT EXISTS source_type text NOT NULL DEFAULT 'own',
  ADD COLUMN IF NOT EXISTS publication_mode text NOT NULL DEFAULT 'original',
  ADD COLUMN IF NOT EXISTS review_status text NOT NULL DEFAULT 'published',
  ADD COLUMN IF NOT EXISTS review_reason text;