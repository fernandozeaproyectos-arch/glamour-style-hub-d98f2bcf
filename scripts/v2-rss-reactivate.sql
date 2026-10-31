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
