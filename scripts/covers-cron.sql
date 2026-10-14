-- Aplicar DESPUÉS de publicar /api/public/hooks/cover-cycle.
-- Reutiliza el secreto existente: no crea ni muestra claves.
DO $$ BEGIN
 IF (SELECT count(*) FROM vault.decrypted_secrets WHERE name='editorial_cron_secret')<>1
 THEN RAISE EXCEPTION 'Debe existir exactamente un editorial_cron_secret'; END IF;
END $$;
SELECT cron.schedule('cover-cycle','*/5 * * * *',$job$
 SELECT net.http_post(
 url:='https://glamouryestilo.com/api/public/hooks/cover-cycle',
 headers:=jsonb_build_object('Content-Type','application/json','x-editorial-key',
 (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='editorial_cron_secret')),
 body:='{}'::jsonb,timeout_milliseconds:=180000);
$job$);
