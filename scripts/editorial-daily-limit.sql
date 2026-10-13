-- Límite global de 50 nuevas publicaciones por día de America/Bogota.
-- Ejecutar una vez en Cloud → SQL editor. No modifica artículos históricos.
BEGIN;
CREATE TABLE IF NOT EXISTS public.editorial_daily_publications (
  publication_day date PRIMARY KEY,
  publication_count integer NOT NULL CHECK (publication_count >= 0)
);
ALTER TABLE public.editorial_daily_publications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.editorial_daily_publications FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.editorial_daily_publications TO service_role;

CREATE OR REPLACE FUNCTION public.enforce_editorial_daily_limit()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $body$
DECLARE
  day_now date := (clock_timestamp() AT TIME ZONE 'America/Bogota')::date;
  day_start timestamptz := day_now::timestamp AT TIME ZONE 'America/Bogota';
  day_end timestamptz := (day_now + 1)::timestamp AT TIME ZONE 'America/Bogota';
  used integer;
BEGIN
  IF NOT NEW.is_published THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' THEN
    IF OLD.is_published THEN RETURN NEW; END IF;
  END IF;
  -- Row-level conflict locking serializes concurrent publications. A rejection
  -- rolls back the increment; unpublishing/deleting does not refund a slot.
  INSERT INTO public.editorial_daily_publications AS quota (publication_day, publication_count)
  SELECT day_now, count(*)::integer + 1 FROM public.articles
  WHERE is_published AND published_at >= day_start AND published_at < day_end
  ON CONFLICT (publication_day)
  DO UPDATE SET publication_count = quota.publication_count + 1
  RETURNING publication_count INTO used;
  IF used > 50 THEN
    RAISE EXCEPTION 'Límite diario alcanzado: máximo 50 publicaciones por día (America/Bogota)'
      USING ERRCODE = '23514';
  END IF;
  NEW.published_at := clock_timestamp();
  RETURN NEW;
END;
$body$;
REVOKE ALL ON FUNCTION public.enforce_editorial_daily_limit() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS editorial_daily_limit ON public.articles;
CREATE TRIGGER editorial_daily_limit
BEFORE INSERT OR UPDATE OF is_published ON public.articles
FOR EACH ROW EXECUTE FUNCTION public.enforce_editorial_daily_limit();
COMMIT;
