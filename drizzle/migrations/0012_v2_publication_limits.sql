-- Atomic publication quotas across cron, admin and concurrent workers.
-- No changes to retired v1 tables or existing content.
CREATE TABLE IF NOT EXISTS public.ge_publication_slots (
 article_id uuid PRIMARY KEY,
 published_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS ge_publication_slots_time ON public.ge_publication_slots(published_at);
ALTER TABLE public.ge_publication_slots ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ge_publication_slots FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.ge_publication_slots TO service_role;
LOCK TABLE public.ge_articles IN SHARE ROW EXCLUSIVE MODE;
INSERT INTO public.ge_publication_slots(article_id,published_at)
 SELECT id,created_at FROM public.ge_articles
 WHERE status='published' AND created_at >= ((clock_timestamp() AT TIME ZONE 'America/Bogota')::date::timestamp AT TIME ZONE 'America/Bogota')
 ON CONFLICT DO NOTHING;
CREATE OR REPLACE FUNCTION public.ge_enforce_publication_limits()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE current_time_utc timestamptz; day_start timestamptz;
BEGIN
 IF NEW.status <> 'published' THEN RETURN NEW; END IF;
 IF TG_OP='UPDATE' THEN
  IF OLD.status='published' THEN RETURN NEW; END IF;
 END IF;
 PERFORM pg_advisory_xact_lock(hashtext('ge_publication_limits_v1'));
 IF EXISTS(SELECT 1 FROM public.ge_publication_slots WHERE article_id=NEW.id) THEN RETURN NEW; END IF;
 current_time_utc := clock_timestamp();
 day_start := (current_time_utc AT TIME ZONE 'America/Bogota')::date::timestamp AT TIME ZONE 'America/Bogota';
 IF (SELECT count(*) FROM public.ge_publication_slots WHERE published_at >= day_start) >= 50
 OR (SELECT count(*) FROM public.ge_publication_slots WHERE published_at > current_time_utc - interval '30 minutes') >= 5 THEN
  RAISE EXCEPTION 'GE_PUBLICATION_LIMIT: 5 por 30 minutos / 50 por día America/Bogota' USING ERRCODE='23514';
 END IF;
 INSERT INTO public.ge_publication_slots(article_id,published_at) VALUES(NEW.id,current_time_utc);
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.ge_enforce_publication_limits() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS ge_article_publication_limits ON public.ge_articles;
CREATE TRIGGER ge_article_publication_limits AFTER INSERT OR UPDATE OF status ON public.ge_articles
 FOR EACH ROW EXECUTE FUNCTION public.ge_enforce_publication_limits();
