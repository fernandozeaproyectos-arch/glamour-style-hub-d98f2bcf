-- Reuse the existing private cron secret; exactly one independent agenda job.
BEGIN;
DO $$
DECLARE matches integer;task_id bigint;cmd text;
BEGIN
 IF to_regclass('public.ge_agenda_sources') IS NULL THEN RAISE EXCEPTION 'Instala primero la migración de agenda 2.0'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.ge_config WHERE key='cron_secret' AND length(value)>0) THEN RAISE EXCEPTION 'Falta el secreto existente del cron'; END IF;
 SELECT count(*),min(jobid) INTO matches,task_id FROM cron.job WHERE jobname='v2-agenda' OR (command LIKE '%/api/public/hooks/agenda''%' OR command LIKE '%/api/public/hooks/agenda"%' OR command LIKE '%/api/public/hooks/agenda?%');
 IF matches>1 THEN RAISE EXCEPTION 'Hay % tareas de agenda; revisa duplicados antes de continuar',matches; END IF;
 cmd:=$cmd$SELECT net.http_post(url:='https://glamouryestilo.com/api/public/hooks/agenda',headers:=jsonb_build_object('content-type','application/json','x-cron-secret',(SELECT value FROM public.ge_config WHERE key='cron_secret')),body:='{}'::jsonb,timeout_milliseconds:=240000);$cmd$;
 IF matches=1 THEN PERFORM cron.alter_job(task_id,schedule:='*/30 * * * *',command:=cmd,active:=true);
 ELSE PERFORM cron.schedule('v2-agenda','*/30 * * * *',cmd); END IF;
END $$;
COMMIT;
SELECT jobid,jobname,schedule,active FROM cron.job WHERE jobname='v2-agenda' OR (command LIKE '%/api/public/hooks/agenda''%' OR command LIKE '%/api/public/hooks/agenda"%' OR command LIKE '%/api/public/hooks/agenda?%');
