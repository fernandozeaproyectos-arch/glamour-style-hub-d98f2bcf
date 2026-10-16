-- Ejecutar una vez DESPUÉS de desplegar /api/public/hooks/news-inbox.
-- Solo importa borradores. No modifica las tareas editoriales existentes.
DO $$ BEGIN
 IF (SELECT count(*) FROM vault.decrypted_secrets WHERE name='editorial_cron_secret')<>1
 THEN RAISE EXCEPTION 'Debe existir exactamente un editorial_cron_secret'; END IF;
END $$;
SELECT cron.schedule('news-inbox','7 * * * *',$job$
 SELECT net.http_post(
 url:='https://glamouryestilo.com/api/public/hooks/news-inbox',
 headers:=jsonb_build_object('Content-Type','application/json','x-editorial-key',
 (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='editorial_cron_secret')),
 body:='{}'::jsonb,timeout_milliseconds:=60000);
$job$);
