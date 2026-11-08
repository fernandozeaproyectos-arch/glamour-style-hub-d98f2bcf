-- Corrige el desfase de segundos: cinco noticias por intervalo fijo :00/:30.
BEGIN;
CREATE OR REPLACE FUNCTION public.ge_enforce_publication_limits()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE current_time_utc timestamptz; window_start timestamptz;
BEGIN
 IF NEW.status <> 'published' THEN RETURN NEW; END IF;
 IF TG_OP='UPDATE' THEN
   IF OLD.status='published' THEN RETURN NEW; END IF;
 END IF;
 PERFORM pg_advisory_xact_lock(hashtext('ge_publication_limits_v1'));
 IF EXISTS(SELECT 1 FROM public.ge_publication_slots WHERE article_id=NEW.id) THEN RETURN NEW; END IF;
 current_time_utc:=clock_timestamp();
 window_start:=date_bin(interval '30 minutes',current_time_utc,TIMESTAMPTZ '2000-01-01 00:00:00+00');
 IF (SELECT count(*) FROM public.ge_publication_slots WHERE published_at>=window_start AND published_at<window_start+interval '30 minutes')>=5 THEN
   RAISE EXCEPTION 'GE_PUBLICATION_LIMIT: 5 por 30 minutos; sin cupo diario' USING ERRCODE='23514';
 END IF;
 INSERT INTO public.ge_publication_slots(article_id,published_at)VALUES(NEW.id,current_time_utc);
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.ge_enforce_publication_limits() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS ge_article_publication_limits ON public.ge_articles;
CREATE TRIGGER ge_article_publication_limits AFTER INSERT OR UPDATE OF status ON public.ge_articles
FOR EACH ROW EXECUTE FUNCTION public.ge_enforce_publication_limits();
NOTIFY pgrst, 'reload schema';
COMMIT;
-- Ejecuta una pasada ahora; no muestra la clave privada.
SELECT net.http_post(
 url:='https://glamouryestilo.com/api/public/hooks/ingest',
 headers:=jsonb_build_object('content-type','application/json','x-cron-secret',(SELECT value FROM public.ge_config WHERE key='cron_secret')),
 body:='{}'::jsonb,timeout_milliseconds:=240000
) AS solicitud_id;
