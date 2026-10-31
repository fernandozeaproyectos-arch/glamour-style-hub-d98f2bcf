-- All supplied venues enter the discovery rotation; linked does not mean published coverage.
ALTER TABLE public.ge_agenda_sources ADD COLUMN IF NOT EXISTS pending_urls jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.ge_agenda_venues ADD COLUMN IF NOT EXISTS discovery_state text NOT NULL DEFAULT 'pending';
ALTER TABLE public.ge_agenda_venues ADD COLUMN IF NOT EXISTS discovery_source_id uuid REFERENCES public.ge_agenda_sources(id) ON DELETE SET NULL;
ALTER TABLE public.ge_agenda_venues ADD COLUMN IF NOT EXISTS discovery_checked_at timestamptz;
ALTER TABLE public.ge_agenda_venues ADD COLUMN IF NOT EXISTS discovery_next_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE public.ge_agenda_venues ADD COLUMN IF NOT EXISTS discovery_attempts integer NOT NULL DEFAULT 0;
ALTER TABLE public.ge_agenda_venues ADD COLUMN IF NOT EXISTS discovery_error text;
ALTER TABLE public.ge_agenda_venues ADD COLUMN IF NOT EXISTS discovery_website text;
ALTER TABLE public.ge_agenda_venues ADD COLUMN IF NOT EXISTS discovery_evidence_url text;
ALTER TABLE public.ge_agenda_venues ADD COLUMN IF NOT EXISTS discovery_lease_id uuid;
ALTER TABLE public.ge_agenda_venues ADD COLUMN IF NOT EXISTS discovery_lease_until timestamptz;
CREATE INDEX IF NOT EXISTS ge_agenda_discovery_due ON public.ge_agenda_venues(discovery_next_at) WHERE status <> 'inactive';
CREATE OR REPLACE FUNCTION public.ge_claim_agenda_venues(p_run_id uuid, p_limit integer DEFAULT 12)
RETURNS SETOF public.ge_agenda_venues LANGUAGE sql SECURITY DEFINER SET search_path=public,pg_temp AS $$
 WITH ranked AS (
   SELECT id,discovery_next_at,discovery_attempts,country,city,
    row_number() OVER(PARTITION BY country,city ORDER BY discovery_attempts,discovery_next_at,id) AS city_rank
   FROM public.ge_agenda_venues
   WHERE status <> 'inactive' AND discovery_next_at <= clock_timestamp()
    AND (discovery_source_id IS NULL OR discovery_state <> 'linked')
    AND (discovery_lease_until IS NULL OR discovery_lease_until < clock_timestamp())
 ), candidates AS (
   SELECT v.id FROM public.ge_agenda_venues v JOIN ranked r ON v.id=r.id
   ORDER BY r.discovery_attempts,r.city_rank,r.discovery_next_at,r.country,r.city,v.id
   LIMIT least(greatest(p_limit,0),24) FOR UPDATE OF v SKIP LOCKED
 )
 UPDATE public.ge_agenda_venues SET discovery_lease_id=p_run_id,
  discovery_lease_until=clock_timestamp()+interval '3 minutes'
 WHERE id IN(SELECT id FROM candidates) RETURNING *;
$$;
REVOKE ALL ON FUNCTION public.ge_claim_agenda_venues(uuid,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ge_claim_agenda_venues(uuid,integer) TO service_role;
CREATE OR REPLACE FUNCTION public.ge_agenda_coverage_status()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object(
  'id',v.id,'country',v.country,'country_name',v.country_name,'city',v.city,'name',v.name,
  'status',v.status,'discovery_state',v.discovery_state,'discovery_error',v.discovery_error,
  'discovery_checked_at',v.discovery_checked_at,'website',v.discovery_website,
  'source_enabled',s.enabled,'source_last_error',s.last_error,
  'events',coalesce(e.n,0)
 ) ORDER BY v.country,v.city,v.name),'[]'::jsonb)
 FROM public.ge_agenda_venues v
 LEFT JOIN public.ge_agenda_sources s ON s.id=v.discovery_source_id
 LEFT JOIN LATERAL (
  SELECT count(*) n FROM public.ge_events ev WHERE ev.country=v.country
   AND lower(regexp_replace(coalesce(ev.venue,''),'\s*\([^)]*\)','','g'))=lower(regexp_replace(v.name,'\s*\([^)]*\)','','g'))
   AND (lower(ev.city)=lower(v.city) OR lower(ev.city)=lower(v.verified_city))
   AND ev.agenda_status='scheduled'
   AND coalesce(ev.agenda_visible_until,ev.starts_at)>=now()
 ) e ON true;
$$;
REVOKE ALL ON FUNCTION public.ge_agenda_coverage_status() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ge_agenda_coverage_status() TO service_role;
-- Existing private table permissions remain private; no location or visitor IP is stored.
NOTIFY pgrst, 'reload schema';
