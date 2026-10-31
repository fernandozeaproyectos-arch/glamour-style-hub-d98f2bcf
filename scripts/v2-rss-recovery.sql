-- Instalación de cupos + reactivación + solicitud inmediata. No elimina noticias.
BEGIN;
-- Atomic publication quotas across cron, admin and concurrent workers.
-- No changes to retired v1 tables or existing content.
CREATE TABLE IF NOT EXISTS public.ge_publication_slots (
 article_id uuid PRIMARY KEY,
 published_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS ge_publication_slots_time ON public.ge_publication_slots(published_at);
ALTER TABLE public.ge_publication_slots ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ge_publication_slots FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.ge_publication_slots TO service_role;
LOCK TABLE public.ge_articles IN SHARE ROW EXCLUSIVE MODE;
INSERT INTO public.ge_publication_slots(article_id,published_at)
 SELECT id,created_at FROM public.ge_articles
 WHERE status='published' AND created_at >= ((clock_timestamp() AT TIME ZONE 'America/Bogota')::date::timestamp AT TIME ZONE 'America/Bogota')
 ON CONFLICT DO NOTHING;
CREATE OR REPLACE FUNCTION public.ge_enforce_publication_limits()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE current_time_utc timestamptz; day_start timestamptz;
BEGIN
 IF NEW.status <> 'published' THEN RETURN NEW; END IF;
 IF TG_OP='UPDATE' THEN
  IF OLD.status='published' THEN RETURN NEW; END IF;
 END IF;
 PERFORM pg_advisory_xact_lock(hashtext('ge_publication_limits_v1'));
 IF EXISTS(SELECT 1 FROM public.ge_publication_slots WHERE article_id=NEW.id) THEN RETURN NEW; END IF;
 current_time_utc := clock_timestamp();
 day_start := (current_time_utc AT TIME ZONE 'America/Bogota')::date::timestamp AT TIME ZONE 'America/Bogota';
 IF (SELECT count(*) FROM public.ge_publication_slots WHERE published_at >= day_start) >= 50
 OR (SELECT count(*) FROM public.ge_publication_slots WHERE published_at > current_time_utc - interval '30 minutes') >= 5 THEN
  RAISE EXCEPTION 'GE_PUBLICATION_LIMIT: 5 por 30 minutos / 50 por día America/Bogota' USING ERRCODE='23514';
 END IF;
 INSERT INTO public.ge_publication_slots(article_id,published_at) VALUES(NEW.id,current_time_utc);
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.ge_enforce_publication_limits() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS ge_article_publication_limits ON public.ge_articles;
CREATE TRIGGER ge_article_publication_limits AFTER INSERT OR UPDATE OF status ON public.ge_articles
 FOR EACH ROW EXECUTE FUNCTION public.ge_enforce_publication_limits();

-- One owner-authorized catch-up batch: at most 65 on October 30 Bogotá, 50 on every other day.
-- Retains the rolling 5/30-minute limit and immutable publication ledger.
CREATE OR REPLACE FUNCTION public.ge_news_daily_limit(p_at timestamptz DEFAULT clock_timestamp())
RETURNS integer LANGUAGE sql STABLE SET search_path=public,pg_temp AS $$
 SELECT CASE WHEN (p_at AT TIME ZONE 'America/Bogota')::date = DATE '2026-10-30' THEN 65 ELSE 50 END;
$$;
REVOKE ALL ON FUNCTION public.ge_news_daily_limit(timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ge_news_daily_limit(timestamptz) TO service_role;
CREATE OR REPLACE FUNCTION public.ge_enforce_publication_limits()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE current_time_utc timestamptz; day_start timestamptz; daily_limit integer;
BEGIN
 IF NEW.status <> 'published' THEN RETURN NEW; END IF;
 IF TG_OP='UPDATE' THEN
  IF OLD.status='published' THEN RETURN NEW; END IF;
 END IF;
 PERFORM pg_advisory_xact_lock(hashtext('ge_publication_limits_v1'));
 IF EXISTS(SELECT 1 FROM public.ge_publication_slots WHERE article_id=NEW.id) THEN RETURN NEW; END IF;
 current_time_utc := clock_timestamp();
 daily_limit := public.ge_news_daily_limit(current_time_utc);
 day_start := (current_time_utc AT TIME ZONE 'America/Bogota')::date::timestamp AT TIME ZONE 'America/Bogota';
 IF (SELECT count(*) FROM public.ge_publication_slots WHERE published_at >= day_start) >= daily_limit
 OR (SELECT count(*) FROM public.ge_publication_slots WHERE published_at > current_time_utc - interval '30 minutes') >= 5 THEN
  RAISE EXCEPTION 'GE_PUBLICATION_LIMIT: 5 por 30 minutos / % por día America/Bogota', daily_limit USING ERRCODE='23514';
 END IF;
 INSERT INTO public.ge_publication_slots(article_id,published_at) VALUES(NEW.id,current_time_utc);
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.ge_enforce_publication_limits() FROM PUBLIC, anon, authenticated;

COMMIT;
-- Reactiva únicamente el RSS de noticias 2.0. No muestra secretos.
-- Mantiene el cupo diario aprobado; ejecutar un cron no elimina ese límite.
BEGIN;
DO $$
DECLARE target_id bigint; candidate record; command_sql text; request_id bigint;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.ge_config WHERE key='cron_secret' AND length(value)>0) THEN
  RAISE EXCEPTION 'Falta la configuración privada existente del cron';
 END IF;
 SELECT jobid INTO target_id FROM cron.job WHERE jobname='v2-ingest' LIMIT 1;
 IF target_id IS NULL THEN
  SELECT min(jobid) INTO target_id FROM cron.job
  WHERE command LIKE '%/api/public/hooks/ingest''%' OR command LIKE '%/api/public/hooks/ingest"%' OR command LIKE '%/api/public/hooks/ingest?%';
 END IF;
 command_sql:=$cmd$SELECT net.http_post(url:='https://glamouryestilo.com/api/public/hooks/ingest',headers:=jsonb_build_object('content-type','application/json','x-cron-secret',(SELECT value FROM public.ge_config WHERE key='cron_secret')),body:='{}'::jsonb,timeout_milliseconds:=240000);$cmd$;
 IF target_id IS NULL THEN target_id:=cron.schedule('v2-ingest','*/30 * * * *',command_sql);
 ELSE PERFORM cron.alter_job(target_id,schedule:='*/30 * * * *',command:=command_sql,active:=true);END IF;
 -- Retain history but disable duplicate jobs for this exact v2 news endpoint only.
 FOR candidate IN SELECT jobid FROM cron.job WHERE jobid<>target_id AND
 (command LIKE '%/api/public/hooks/ingest''%' OR command LIKE '%/api/public/hooks/ingest"%' OR command LIKE '%/api/public/hooks/ingest?%') LOOP
  PERFORM cron.alter_job(candidate.jobid,active:=false);
 END LOOP;
 SELECT net.http_post(url:='https://glamouryestilo.com/api/public/hooks/ingest',headers:=jsonb_build_object('content-type','application/json','x-cron-secret',(SELECT value FROM public.ge_config WHERE key='cron_secret')),body:='{}'::jsonb,timeout_milliseconds:=240000) INTO request_id;
 INSERT INTO public.ge_config(key,value)VALUES('rss_reactivation_request_id',request_id::text)
 ON CONFLICT(key)DO UPDATE SET value=excluded.value,updated_at=clock_timestamp();
END $$;
COMMIT;
SELECT jobid,jobname,schedule,active FROM cron.job WHERE jobname='v2-ingest';
SELECT count(*) AS publicadas_hoy_bogota FROM public.ge_articles WHERE status='published'
 AND created_at >= ((clock_timestamp() AT TIME ZONE 'America/Bogota')::date::timestamp AT TIME ZONE 'America/Bogota');
-- A request ID confirms enqueueing only. Check the actual response using v2-rss-check.sql.
SELECT value AS solicitud_inmediata FROM public.ge_config WHERE key='rss_reactivation_request_id';
