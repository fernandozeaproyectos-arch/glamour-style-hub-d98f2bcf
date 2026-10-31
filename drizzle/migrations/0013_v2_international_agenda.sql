-- Separate v2 agenda state. No retired agenda_* or news tables are modified.
CREATE TABLE IF NOT EXISTS public.ge_agenda_sources (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),name text NOT NULL,url text NOT NULL UNIQUE CHECK(url LIKE 'https://%'),
 country text NOT NULL,city text,venue text,timezone text NOT NULL,format text NOT NULL DEFAULT 'auto' CHECK(format IN('auto','rss','ical')),
 enabled boolean NOT NULL DEFAULT true,cursor integer NOT NULL DEFAULT 0,failures integer NOT NULL DEFAULT 0,
 next_check_at timestamptz NOT NULL DEFAULT now(),last_checked_at timestamptz,last_success_at timestamptz,last_error text,
 last_candidates integer NOT NULL DEFAULT 0,lease_id uuid,lease_until timestamptz,created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ge_agenda_source_due ON public.ge_agenda_sources(enabled,next_check_at);
CREATE TABLE IF NOT EXISTS public.ge_agenda_venues (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),country text NOT NULL,country_name text NOT NULL,city text NOT NULL,
 name text NOT NULL,venue_key text NOT NULL,timezone text NOT NULL,status text NOT NULL DEFAULT 'candidate' CHECK(status IN('candidate','verified','inactive')),
 verified_city text,source_url text,verified_at timestamptz,UNIQUE(country,city,venue_key)
);
CREATE TABLE IF NOT EXISTS public.ge_agenda_reviews (
 fingerprint text PRIMARY KEY,source_id uuid NOT NULL REFERENCES public.ge_agenda_sources(id) ON DELETE CASCADE,
 reason text NOT NULL,event jsonb NOT NULL DEFAULT '{}'::jsonb,retry_after timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.ge_agenda_runs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),started_at timestamptz NOT NULL DEFAULT now(),finished_at timestamptz,status text NOT NULL DEFAULT 'running',report jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE TABLE IF NOT EXISTS public.ge_agenda_photos(subject_key text PRIMARY KEY,photo jsonb,expires_at timestamptz NOT NULL);
ALTER TABLE public.ge_agenda_photos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ge_agenda_photos FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.ge_agenda_photos TO service_role;
ALTER TABLE public.ge_events ADD COLUMN IF NOT EXISTS agenda_image_credit text;
ALTER TABLE public.ge_events ADD COLUMN IF NOT EXISTS agenda_image_license text;
ALTER TABLE public.ge_events ADD COLUMN IF NOT EXISTS agenda_image_source text;
ALTER TABLE public.ge_events ADD COLUMN IF NOT EXISTS agenda_image_caption text;
ALTER TABLE public.ge_events ADD COLUMN IF NOT EXISTS agenda_source_id uuid REFERENCES public.ge_agenda_sources(id) ON DELETE SET NULL;
ALTER TABLE public.ge_events ADD COLUMN IF NOT EXISTS agenda_fingerprint text;
ALTER TABLE public.ge_events ADD COLUMN IF NOT EXISTS agenda_timezone text;
ALTER TABLE public.ge_events ADD COLUMN IF NOT EXISTS agenda_date_precision text;
ALTER TABLE public.ge_events ADD COLUMN IF NOT EXISTS agenda_starts_on date;
ALTER TABLE public.ge_events ADD COLUMN IF NOT EXISTS agenda_visible_until timestamptz;
ALTER TABLE public.ge_events ADD COLUMN IF NOT EXISTS agenda_status text DEFAULT 'scheduled';
CREATE UNIQUE INDEX IF NOT EXISTS ge_event_fingerprint ON public.ge_events(agenda_fingerprint) WHERE agenda_fingerprint IS NOT NULL;
-- An official event page can have multiple genuine performances: the fingerprint distinguishes them.
ALTER TABLE public.ge_events DROP CONSTRAINT IF EXISTS ge_events_source_url_key;
CREATE INDEX IF NOT EXISTS ge_events_source_url_idx ON public.ge_events(source_url);
CREATE INDEX IF NOT EXISTS ge_events_visibility_idx ON public.ge_events(agenda_visible_until);
ALTER TABLE public.ge_agenda_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ge_agenda_venues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ge_agenda_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ge_agenda_runs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ge_agenda_sources,public.ge_agenda_venues,public.ge_agenda_reviews,public.ge_agenda_runs FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.ge_agenda_sources,public.ge_agenda_venues,public.ge_agenda_reviews,public.ge_agenda_runs TO service_role;
CREATE OR REPLACE FUNCTION public.ge_claim_agenda_sources(p_run_id uuid,p_limit integer DEFAULT 40)
RETURNS SETOF public.ge_agenda_sources LANGUAGE sql SECURITY DEFINER SET search_path=public,pg_temp AS $$
 UPDATE public.ge_agenda_sources SET lease_id=p_run_id,lease_until=clock_timestamp()+interval '5 minutes'
 WHERE id IN(SELECT id FROM public.ge_agenda_sources WHERE enabled AND next_check_at <= clock_timestamp()
 AND (lease_until IS NULL OR lease_until<clock_timestamp()) ORDER BY next_check_at,id LIMIT least(greatest(p_limit,0),40) FOR UPDATE SKIP LOCKED)
 RETURNING *;
$$;
REVOKE ALL ON FUNCTION public.ge_claim_agenda_sources(uuid,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ge_claim_agenda_sources(uuid,integer) TO service_role;
-- Admin health view returns scheduling facts only, never a job command or secret.
CREATE OR REPLACE FUNCTION public.ge_agenda_schedule_status()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT jsonb_build_object('jobs',count(*),'active',coalesce(bool_or(active),false),'schedule',max(schedule))
 FROM cron.job WHERE jobname='v2-agenda'
 OR command LIKE '%/api/public/hooks/agenda''%'
 OR command LIKE '%/api/public/hooks/agenda"%'
 OR command LIKE '%/api/public/hooks/agenda?%';
$$;
REVOKE ALL ON FUNCTION public.ge_agenda_schedule_status() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ge_agenda_schedule_status() TO service_role;
