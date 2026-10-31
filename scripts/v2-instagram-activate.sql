-- Run the migration 0015 first, then this schedule. OAuth remains required before publishing.
BEGIN;
DO $$
DECLARE task_id bigint; matches integer; cmd text; old_job record;
BEGIN
 IF to_regclass('public.ge_instagram_jobs') IS NULL THEN RAISE EXCEPTION 'Instala primero 0015_v2_instagram.sql'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.ge_config WHERE key='cron_secret' AND length(value)>0) THEN RAISE EXCEPTION 'Falta el secreto existente del cron'; END IF;
 SELECT count(*),min(jobid) INTO matches,task_id FROM cron.job WHERE jobname='v2-instagram' OR command LIKE '%/api/public/hooks/instagram''%';
 IF matches>1 THEN RAISE EXCEPTION 'Hay tareas duplicadas de Instagram; revisa antes de continuar'; END IF;
 -- Replace previous Instagram schedules without deleting their history; other automation is untouched.
 FOR old_job IN SELECT jobid FROM cron.job WHERE active AND jobname ILIKE '%instagram%' AND jobname<>'v2-instagram' AND jobid IS DISTINCT FROM task_id LOOP
  PERFORM cron.alter_job(old_job.jobid,active:=false);
 END LOOP;
 cmd:=$cmd$SELECT net.http_post(url:='https://glamouryestilo.com/api/public/hooks/instagram',headers:=jsonb_build_object('content-type','application/json','x-cron-secret',(SELECT value FROM public.ge_config WHERE key='cron_secret')),body:='{}'::jsonb,timeout_milliseconds:=240000);$cmd$;
 IF matches=1 THEN PERFORM cron.alter_job(task_id,schedule:='0 */2 * * *',command:=cmd,active:=true);
 ELSE PERFORM cron.schedule('v2-instagram','0 */2 * * *',cmd); END IF;
END $$;
COMMIT;
SELECT jobid,jobname,schedule,active FROM cron.job WHERE jobname='v2-instagram';
