ALTER TABLE public.articles
  ADD COLUMN IF NOT EXISTS cover_image_hash TEXT,
  ADD COLUMN IF NOT EXISTS cover_image_etag TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS articles_cover_image_hash_unique
  ON public.articles (cover_image_hash)
  WHERE cover_image_hash IS NOT NULL;

CREATE INDEX IF NOT EXISTS articles_cover_image_etag_idx
  ON public.articles (cover_image_etag)
  WHERE cover_image_etag IS NOT NULL;