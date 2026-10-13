-- Restauración manual del job 3 desde el respaldo, sin imprimir sus headers.
-- Antes: pausar el motor y comprobar qué versión atiende el destino restaurado.
BEGIN;
DO $$
DECLARE previous editorial_ops.cron_backup%ROWTYPE;
BEGIN
  SELECT * INTO previous FROM editorial_ops.cron_backup WHERE jobid = 3;
  IF NOT FOUND OR previous.jobname <> 'editorial-cycle-hourly' THEN
    RAISE EXCEPTION 'No existe el respaldo esperado';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobid = 3 AND jobname = previous.jobname) THEN
    RAISE EXCEPTION 'La tarea actual no coincide con el respaldo';
  END IF;
  PERFORM cron.alter_job(job_id := previous.jobid, schedule := previous.schedule,
    command := previous.command, active := previous.active);
END $$;
COMMIT;
SELECT jobid, jobname, schedule, active FROM cron.job WHERE jobid = 3;
