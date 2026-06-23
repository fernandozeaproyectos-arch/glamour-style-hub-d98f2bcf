-- Dedupe existing duplicated covers: conserva la más antigua, vacía las demás
-- para que el endpoint de backfill les asigne una imagen real y única.
WITH ranked AS (
  SELECT id,
         cover_image_url,
         ROW_NUMBER() OVER (PARTITION BY cover_image_url ORDER BY published_at ASC, created_at ASC) AS rn
    FROM public.articles
   WHERE cover_image_url IS NOT NULL AND cover_image_url <> ''
)
UPDATE public.articles a
   SET cover_image_url = NULL
  FROM ranked r
 WHERE a.id = r.id AND r.rn > 1;