-- Noticias y agenda 2.0: revisión permanente cada 30 minutos y petición inmediata.
-- Conserva el límite aprobado de noticias y las fuentes desactivadas voluntariamente.
-- No cambia Instagram, contraseñas, contenido ni tablas de la versión retirada.
BEGIN;
DO $$
DECLARE
 task record; duplicate record; target_id bigint; command_sql text;
 request_id bigint; endpoint text;
BEGIN
 IF to_regclass('public.ge_agenda_sources') IS NULL THEN
  RAISE EXCEPTION 'Falta instalar la agenda 2.0';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM public.ge_config WHERE key='cron_secret' AND length(value)>0) THEN
  RAISE EXCEPTION 'Falta el secreto privado existente del cron';
 END IF;
 FOR task IN SELECT * FROM (VALUES
  ('v2-ingest','ingest','rss_reactivation_request_id'),
  ('v2-agenda','agenda','agenda_reactivation_request_id')
 ) AS jobs(name,hook,receipt_key) LOOP
  endpoint := '/api/public/hooks/' || task.hook;
  target_id := NULL;
  SELECT jobid INTO target_id FROM cron.job WHERE jobname=task.name LIMIT 1;
  IF target_id IS NULL THEN
   SELECT min(jobid) INTO target_id FROM cron.job
   WHERE command LIKE '%' || endpoint || '''%'
      OR command LIKE '%' || endpoint || '"%'
      OR command LIKE '%' || endpoint || '?%';
  END IF;
  command_sql := format($cmd$
   SELECT net.http_post(
    url := %L,
    headers := jsonb_build_object('content-type','application/json','x-cron-secret',
     (SELECT value FROM public.ge_config WHERE key='cron_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 240000
   );
  $cmd$, 'https://glamouryestilo.com' || endpoint);
  IF target_id IS NULL THEN
   target_id := cron.schedule(task.name,'*/30 * * * *',command_sql);
  ELSE
   PERFORM cron.alter_job(target_id,schedule:='*/30 * * * *',command:=command_sql,active:=true);
  END IF;
  FOR duplicate IN SELECT jobid FROM cron.job WHERE jobid<>target_id AND
   (command LIKE '%' || endpoint || '''%'
    OR command LIKE '%' || endpoint || '"%'
    OR command LIKE '%' || endpoint || '?%') LOOP
   PERFORM cron.alter_job(duplicate.jobid,active:=false);
  END LOOP;
  SELECT net.http_post(
   url := 'https://glamouryestilo.com' || endpoint,
   headers := jsonb_build_object('content-type','application/json','x-cron-secret',
    (SELECT value FROM public.ge_config WHERE key='cron_secret')),
   body := '{}'::jsonb,
   timeout_milliseconds := 240000
  ) INTO request_id;
  INSERT INTO public.ge_config(key,value) VALUES(task.receipt_key,request_id::text)
  ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=clock_timestamp();
 END LOOP;
END $$;
COMMIT;

-- El ID de petición solo confirma que se encoló; no equivale a publicación.
SELECT jobid,jobname,schedule,active
FROM cron.job
WHERE jobname IN ('v2-ingest','v2-agenda')
ORDER BY jobname;
