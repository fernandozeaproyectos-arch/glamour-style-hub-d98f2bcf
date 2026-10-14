-- Corrección puntual: misma fotografía y licencia, URL original comprobada HTTP 200.
-- No modifica el texto, estado de publicación ni otras noticias.
UPDATE public.articles
SET cover_image_url = 'https://upload.wikimedia.org/wikipedia/commons/a/ad/Timbiriche.jpg'
WHERE id = 'db19a9d2-56ea-4613-ab3a-1ed52efe92de'
  AND cover_image_url = 'https://upload.wikimedia.org/wikipedia/commons/0/00/Timbiriche.jpg'
RETURNING id, title, cover_image_url, is_published;
