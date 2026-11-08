-- Autorización permanente del propietario: sin cupo diario de noticias.
-- Conserva cinco por intervalo fijo de 30 minutos (:00/:30), deduplicación e historial.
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
CREATE OR REPLACE FUNCTION public.ge_news_daily_limit(p_at timestamptz DEFAULT clock_timestamp())
RETURNS integer LANGUAGE sql STABLE SET search_path=public,pg_temp AS $$ SELECT NULL::integer; $$;
REVOKE ALL ON FUNCTION public.ge_news_daily_limit(timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ge_news_daily_limit(timestamptz) TO service_role;
CREATE OR REPLACE FUNCTION public.ge_enforce_publication_limits()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE current_time_utc timestamptz; window_start timestamptz;
BEGIN
 IF NEW.status <> 'published' THEN RETURN NEW; END IF;
 IF TG_OP='UPDATE' THEN
   IF OLD.status='published' THEN RETURN NEW; END IF;
 END IF;
 PERFORM pg_advisory_xact_lock(hashtext('ge_publication_limits_v1'));
 IF EXISTS(SELECT 1 FROM public.ge_publication_slots WHERE article_id=NEW.id) THEN RETURN NEW; END IF;
 current_time_utc:=clock_timestamp();
 window_start:=date_bin(interval '30 minutes',current_time_utc,TIMESTAMPTZ '2000-01-01 00:00:00+00');
 IF (SELECT count(*) FROM public.ge_publication_slots WHERE published_at>=window_start AND published_at<window_start+interval '30 minutes')>=5 THEN
   RAISE EXCEPTION 'GE_PUBLICATION_LIMIT: 5 por 30 minutos; sin cupo diario' USING ERRCODE='23514';
 END IF;
 INSERT INTO public.ge_publication_slots(article_id,published_at)VALUES(NEW.id,current_time_utc);
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.ge_enforce_publication_limits() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS ge_article_publication_limits ON public.ge_articles;
CREATE TRIGGER ge_article_publication_limits AFTER INSERT OR UPDATE OF status ON public.ge_articles
FOR EACH ROW EXECUTE FUNCTION public.ge_enforce_publication_limits();
DO $$
DECLARE task_id bigint; command_sql text;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.ge_config WHERE key='cron_secret' AND length(value)>0)THEN
  RAISE EXCEPTION 'Falta el secreto privado existente del cron';
 END IF;
 command_sql:=$cmd$SELECT net.http_post(url:='https://glamouryestilo.com/api/public/hooks/ingest',headers:=jsonb_build_object('content-type','application/json','x-cron-secret',(SELECT value FROM public.ge_config WHERE key='cron_secret')),body:='{}'::jsonb,timeout_milliseconds:=240000);$cmd$;
 SELECT min(jobid) INTO task_id FROM cron.job WHERE jobname='v2-ingest';
 IF task_id IS NULL THEN
  RAISE EXCEPTION 'No se encontró v2-ingest. Revisar programación antes de crear otra tarea.';
 END IF;
 PERFORM cron.alter_job(task_id,schedule:='*/30 * * * *',command:=command_sql,active:=true);
END $$;
NOTIFY pgrst, 'reload schema';
COMMIT;
SELECT jobid,jobname,schedule,active FROM cron.job WHERE jobname='v2-ingest';
-- Ejecuta una pasada ahora; no muestra la clave privada.
SELECT net.http_post(
 url:='https://glamouryestilo.com/api/public/hooks/ingest',
 headers:=jsonb_build_object('content-type','application/json','x-cron-secret',(SELECT value FROM public.ge_config WHERE key='cron_secret')),
 body:='{}'::jsonb,timeout_milliseconds:=240000
) AS solicitud_id;
