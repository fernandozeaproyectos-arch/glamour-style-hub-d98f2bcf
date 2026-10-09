-- PREPARACIÓN MANUAL EN LOVABLE SQL EDITOR; NO EJECUTADA POR CODEX.
-- Aplicar después de publicar el código nuevo con la pausa activa y comprobar
-- GET autenticado en el dominio público. Reutiliza el job 3 ya identificado.
-- Deja la tarea INACTIVA para realizar el piloto manual antes de programarla.
BEGIN;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobid = 3 AND jobname = 'editorial-cycle-hourly') THEN
    RAISE EXCEPTION 'El job editorial no coincide: no modificar ninguna tarea';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM editorial_ops.cron_backup WHERE jobid = 3 AND jobname = 'editorial-cycle-hourly') THEN
    RAISE EXCEPTION 'Falta el respaldo confirmado de la tarea editorial';
  END IF;
  IF (SELECT count(*) FROM vault.decrypted_secrets WHERE name = 'editorial_cron_secret') <> 1
     OR NOT EXISTS (SELECT 1 FROM vault.decrypted_secrets WHERE name = 'editorial_cron_secret' AND length(decrypted_secret) >= 32) THEN
    RAISE EXCEPTION 'Revisar el secreto editorial en Vault';
  END IF;
END $$;
SELECT cron.alter_job(
  job_id := 3,
  schedule := '*/12 * * * *',
  command := $job$
    SELECT net.http_post(
      url := 'https://glamouryestilo.com/api/public/hooks/editorial-cycle',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-editorial-key', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'editorial_cron_secret')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 180000
    );
  $job$,
  active := false
);
COMMIT;
SELECT jobid, jobname, schedule, active FROM cron.job WHERE jobid = 3;
-- DESPUÉS del piloto satisfactorio, ejecutar aparte:
-- SELECT cron.alter_job(job_id := 3, active := true);
-- El job 4 de Instagram no se modifica.
