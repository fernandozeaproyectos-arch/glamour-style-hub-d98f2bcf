
ALTER TABLE public.articles ALTER COLUMN cover_image_url DROP NOT NULL;

WITH ranked AS (
  SELECT id, cover_image_url,
    row_number() OVER (PARTITION BY cover_image_url ORDER BY published_at ASC, id ASC) AS rn
  FROM public.articles
  WHERE cover_image_url IS NOT NULL AND cover_image_url <> ''
)
UPDATE public.articles a
SET cover_image_url = NULL
FROM ranked r
WHERE a.id = r.id AND r.rn > 1;

CREATE UNIQUE INDEX IF NOT EXISTS articles_cover_image_url_unique
  ON public.articles (cover_image_url)
  WHERE cover_image_url IS NOT NULL;
