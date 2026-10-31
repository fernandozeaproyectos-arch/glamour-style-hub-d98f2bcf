-- Run once in the existing project's SQL editor AFTER deploying the new engine.
-- Reuses the existing task and existing secret. Does not create duplicates.
BEGIN;
DO $$
DECLARE task_id bigint; matches integer;
BEGIN
 SELECT count(*),min(jobid) INTO matches,task_id FROM cron.job
 WHERE jobname='v2-ingest' OR command LIKE '%/api/public/hooks/ingest%';
 IF matches <> 1 THEN RAISE EXCEPTION 'Se esperaba exactamente una tarea de ingesta; encontradas: %',matches; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.ge_config WHERE key='cron_secret' AND length(value)>0) THEN
  RAISE EXCEPTION 'Falta la configuración existente del cron';
 END IF;
 PERFORM cron.alter_job(task_id,schedule:='*/30 * * * *',active:=true,command:=$cmd$
 SELECT net.http_post(
  url := 'https://glamouryestilo.com/api/public/hooks/ingest',
  headers := jsonb_build_object('content-type','application/json','x-cron-secret',(SELECT value FROM public.ge_config WHERE key='cron_secret')),
  body := '{}'::jsonb, timeout_milliseconds := 240000
 );$cmd$);
END $$;
COMMIT;
-- No secrets or full cron command are printed.
SELECT jobid,jobname,schedule,active FROM cron.job WHERE jobname='v2-ingest';
SELECT ran_at,items_seen,generated,target,errors FROM public.ge_ingest_runs ORDER BY ran_at DESC LIMIT 10;
