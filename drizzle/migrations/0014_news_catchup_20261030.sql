-- One owner-authorized catch-up batch: at most 65 on October 30 Bogotá, 50 on every other day.
-- Retains the rolling 5/30-minute limit and immutable publication ledger.
CREATE OR REPLACE FUNCTION public.ge_news_daily_limit(p_at timestamptz DEFAULT clock_timestamp())
RETURNS integer LANGUAGE sql STABLE SET search_path=public,pg_temp AS $$
 SELECT CASE WHEN (p_at AT TIME ZONE 'America/Bogota')::date = DATE '2026-10-30' THEN 65 ELSE 50 END;
$$;
REVOKE ALL ON FUNCTION public.ge_news_daily_limit(timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ge_news_daily_limit(timestamptz) TO service_role;
CREATE OR REPLACE FUNCTION public.ge_enforce_publication_limits()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE current_time_utc timestamptz; day_start timestamptz; daily_limit integer;
BEGIN
 IF NEW.status <> 'published' THEN RETURN NEW; END IF;
 IF TG_OP='UPDATE' THEN
  IF OLD.status='published' THEN RETURN NEW; END IF;
 END IF;
 PERFORM pg_advisory_xact_lock(hashtext('ge_publication_limits_v1'));
 IF EXISTS(SELECT 1 FROM public.ge_publication_slots WHERE article_id=NEW.id) THEN RETURN NEW; END IF;
 current_time_utc := clock_timestamp();
 daily_limit := public.ge_news_daily_limit(current_time_utc);
 day_start := (current_time_utc AT TIME ZONE 'America/Bogota')::date::timestamp AT TIME ZONE 'America/Bogota';
 IF (SELECT count(*) FROM public.ge_publication_slots WHERE published_at >= day_start) >= daily_limit
 OR (SELECT count(*) FROM public.ge_publication_slots WHERE published_at > current_time_utc - interval '30 minutes') >= 5 THEN
  RAISE EXCEPTION 'GE_PUBLICATION_LIMIT: 5 por 30 minutos / % por día America/Bogota', daily_limit USING ERRCODE='23514';
 END IF;
 INSERT INTO public.ge_publication_slots(article_id,published_at) VALUES(NEW.id,current_time_utc);
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.ge_enforce_publication_limits() FROM PUBLIC, anon, authenticated;
