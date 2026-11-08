-- Reparación de la tabla ausente. No borra noticias ni restablece el cupo diario.
BEGIN;
CREATE TABLE IF NOT EXISTS public.ge_publication_slots (
 article_id uuid PRIMARY KEY,
 published_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS ge_publication_slots_time ON public.ge_publication_slots(published_at);
ALTER TABLE public.ge_publication_slots ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ge_publication_slots FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.ge_publication_slots TO service_role;
LOCK TABLE public.ge_articles IN SHARE ROW EXCLUSIVE MODE;
INSERT INTO public.ge_publication_slots(article_id,published_at)
 SELECT id,coalesce(published_at,created_at) FROM public.ge_articles
 WHERE status='published' AND coalesce(published_at,created_at)>clock_timestamp()-interval '30 minutes'
 ON CONFLICT DO NOTHING;
NOTIFY pgrst, 'reload schema';
COMMIT;
SELECT net.http_post(
 url:='https://glamouryestilo.com/api/public/hooks/ingest',
 headers:=jsonb_build_object('content-type','application/json','x-cron-secret',(SELECT value FROM public.ge_config WHERE key='cron_secret')),
 body:='{}'::jsonb,timeout_milliseconds:=240000
) AS solicitud_id;
