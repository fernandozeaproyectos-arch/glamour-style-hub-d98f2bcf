-- Requiere agenda instalada, fuentes autorizadas y AGENDA_AUTOMATION_ENABLED=true.
-- Reutiliza la clave existente de Vault; no imprime su valor ni modifica cron 3/4.
DO $checks$
BEGIN
 IF (SELECT count(*) FROM vault.decrypted_secrets WHERE name='editorial_cron_secret') <> 1
 THEN RAISE EXCEPTION 'Configura exactamente un editorial_cron_secret en Vault'; END IF;
END $checks$;
SELECT cron.schedule('agenda-cycle','*/30 * * * *',$job$
 SELECT net.http_post(
  url := 'https://glamouryestilo.com/api/public/hooks/agenda-cycle',
  headers := jsonb_build_object('Content-Type','application/json','x-editorial-key',
   (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='editorial_cron_secret')),
  body := '{}'::jsonb, timeout_milliseconds := 180000
 );
$job$);
