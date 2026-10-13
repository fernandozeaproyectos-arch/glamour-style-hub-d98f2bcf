-- Agenda internacional. No publica noticias ni carga eventos ficticios.
BEGIN;
CREATE TABLE IF NOT EXISTS public.agenda_cities (
 id text PRIMARY KEY, slug text UNIQUE NOT NULL, name text NOT NULL, region text NOT NULL,
 country_code text NOT NULL, country_name text NOT NULL, time_zone text NOT NULL, priority integer NOT NULL DEFAULT 3, aliases text[] NOT NULL DEFAULT '{}'
);
ALTER TABLE public.agenda_cities ADD COLUMN IF NOT EXISTS aliases text[] NOT NULL DEFAULT '{}';
CREATE TABLE IF NOT EXISTS public.agenda_venues (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), slug text UNIQUE NOT NULL,
 name text NOT NULL, aliases text[] NOT NULL DEFAULT '{}', city_id text NOT NULL REFERENCES public.agenda_cities(id),
 address text, latitude double precision, longitude double precision, kind text NOT NULL DEFAULT 'venue',
 website text CHECK(website IS NULL OR website LIKE 'https://%'), capacity integer CHECK(capacity > 0), verified_at timestamptz, is_verified boolean NOT NULL DEFAULT false,
 CHECK(latitude IS NULL OR latitude BETWEEN -90 AND 90), CHECK(longitude IS NULL OR longitude BETWEEN -180 AND 180),
 CHECK(NOT is_verified OR (verified_at IS NOT NULL AND coalesce(length(address),0)>8 AND coalesce(website,'') LIKE 'https://%'))
);
CREATE TABLE IF NOT EXISTS public.agenda_sources (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL, url text UNIQUE NOT NULL CHECK(url LIKE 'https://%'),
 city_id text REFERENCES public.agenda_cities(id), format text NOT NULL DEFAULT 'jsonld' CHECK(format IN ('jsonld','rss','ticketmaster','manual')),
 enabled boolean NOT NULL DEFAULT false, permission_note text, verified_at timestamptz,
 next_check_at timestamptz NOT NULL DEFAULT now(), last_checked_at timestamptz, last_result text,
 CHECK(NOT enabled OR (verified_at IS NOT NULL AND length(permission_note)>8))
);
ALTER TABLE public.agenda_sources DROP CONSTRAINT IF EXISTS agenda_sources_format_check;
ALTER TABLE public.agenda_sources ADD CONSTRAINT agenda_sources_format_check CHECK(format IN ('jsonld','rss','ticketmaster','manual'));
CREATE TABLE IF NOT EXISTS public.agenda_source_pages (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), source_id uuid NOT NULL REFERENCES public.agenda_sources(id) ON DELETE CASCADE,
 url text NOT NULL CHECK(url LIKE 'https://%'), next_check_at timestamptz NOT NULL DEFAULT now(),last_checked_at timestamptz,last_result text,
 UNIQUE(source_id,url)
);
CREATE INDEX IF NOT EXISTS agenda_source_pages_due ON public.agenda_source_pages(source_id,next_check_at);
CREATE TABLE IF NOT EXISTS public.agenda_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), slug text UNIQUE NOT NULL, identity_key text UNIQUE NOT NULL,
 source_id uuid REFERENCES public.agenda_sources(id), venue_id uuid NOT NULL REFERENCES public.agenda_venues(id),
 name text NOT NULL, artists text[] NOT NULL DEFAULT '{}', genres text[] NOT NULL DEFAULT '{}', category text NOT NULL,
 description text NOT NULL DEFAULT '', series_name text, season_start date, season_end date,
 status text NOT NULL DEFAULT 'confirmed' CHECK(status IN ('confirmed','rescheduled','postponed','cancelled','finished')),
 is_published boolean NOT NULL DEFAULT false, source_url text NOT NULL CHECK(source_url LIKE 'https://%'), verified_at timestamptz NOT NULL,
 updated_at timestamptz NOT NULL DEFAULT now(), image_url text CHECK(image_url IS NULL OR image_url LIKE 'https://%'), image_alt text, image_credit text,
 image_license text, image_license_url text, image_source_url text, image_permission text,
 related_article_ids uuid[] NOT NULL DEFAULT '{}',
 CHECK(category IN ('concert','festival','theater','dance','comedy','family','fair','immersive','special')),
 CHECK(season_end IS NULL OR season_start IS NULL OR season_end >= season_start),
 CHECK(NOT is_published OR length(description) >= 80),
 CHECK(image_url IS NULL OR (coalesce(length(image_alt),0)>3 AND coalesce(length(image_permission),0)>8 AND coalesce(image_source_url,'') LIKE 'https://%'))
);
CREATE TABLE IF NOT EXISTS public.agenda_occurrences (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), event_id uuid NOT NULL REFERENCES public.agenda_events(id) ON DELETE CASCADE,
 source_key text NOT NULL, local_date date NOT NULL, local_time time, time_zone text NOT NULL,
 start_at timestamptz, end_at timestamptz,
 status text NOT NULL DEFAULT 'confirmed' CHECK(status IN ('confirmed','rescheduled','postponed','cancelled','finished')),
 artists text[] NOT NULL DEFAULT '{}', price_min numeric CHECK(price_min >= 0), price_max numeric CHECK(price_max >= 0),
 currency text CHECK(currency ~ '^[A-Z]{3}$'), fees_included boolean, ticket_url text CHECK(ticket_url IS NULL OR ticket_url LIKE 'https://%'), seller text,
 sales_status text NOT NULL DEFAULT 'unknown' CHECK(sales_status IN ('unknown','upcoming','available','sold_out','closed')),
 ticket_checked_at timestamptz, ticket_check_result text, source_url text NOT NULL CHECK(source_url LIKE 'https://%'), verified_at timestamptz NOT NULL,
 UNIQUE(event_id,source_key), CHECK(price_min IS NULL OR price_max IS NULL OR price_max >= price_min),
 CHECK((price_min IS NULL AND price_max IS NULL) OR currency IS NOT NULL),
 CHECK(end_at IS NULL OR start_at IS NULL OR end_at >= start_at)
);
CREATE TABLE IF NOT EXISTS public.agenda_changes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), event_id uuid REFERENCES public.agenda_events(id) ON DELETE CASCADE,
 source_url text NOT NULL, checked_at timestamptz NOT NULL DEFAULT now(), changes jsonb NOT NULL, kind text NOT NULL
);
CREATE TABLE IF NOT EXISTS public.agenda_checks (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), source_id uuid NOT NULL REFERENCES public.agenda_sources(id),
 checked_at timestamptz NOT NULL DEFAULT now(), result text NOT NULL, items integer NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS agenda_upcoming ON public.agenda_occurrences(local_date,event_id);
CREATE INDEX IF NOT EXISTS agenda_city_venues ON public.agenda_venues(city_id);
CREATE INDEX IF NOT EXISTS agenda_source_due ON public.agenda_sources(next_check_at) WHERE enabled;
CREATE INDEX IF NOT EXISTS agenda_events_venue ON public.agenda_events(venue_id) WHERE is_published;
CREATE INDEX IF NOT EXISTS agenda_changes_event ON public.agenda_changes(event_id,checked_at DESC);

-- Atomic writes, concurrency lock, change history and real publication checks.
CREATE OR REPLACE FUNCTION public.agenda_save_event(payload jsonb) RETURNS uuid
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $fn$
DECLARE e public.agenda_events; o public.agenda_occurrences; prior jsonb; event_prior jsonb; item jsonb; saved_id uuid; occurrence_key text; venue public.agenda_venues;
BEGIN
 IF current_user NOT IN ('postgres','service_role') AND NOT public.has_role(auth.uid(),'admin') THEN
  RAISE EXCEPTION 'Acceso editorial requerido'; END IF;
 SELECT * INTO e FROM jsonb_populate_record(NULL::public.agenda_events,payload->'event');
 PERFORM pg_advisory_xact_lock(hashtextextended(e.identity_key,0));
 SELECT * INTO venue FROM public.agenda_venues WHERE id=e.venue_id;
 IF e.is_published AND (NOT coalesce(venue.is_verified,false) OR jsonb_array_length(payload->'occurrences')=0) THEN
  RAISE EXCEPTION 'Recinto y funciones verificados obligatorios'; END IF;
 IF e.source_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.agenda_sources WHERE id=e.source_id) THEN
  RAISE EXCEPTION 'Fuente no registrada'; END IF;
 SELECT to_jsonb(a) INTO event_prior FROM public.agenda_events a WHERE identity_key=e.identity_key;
 INSERT INTO public.agenda_events(slug,identity_key,source_id,venue_id,name,artists,genres,category,description,series_name,season_start,season_end,status,is_published,source_url,verified_at,image_url,image_alt,image_credit,image_license,image_license_url,image_source_url,image_permission,related_article_ids)
 VALUES(e.slug,e.identity_key,e.source_id,e.venue_id,e.name,coalesce(e.artists,'{}'),coalesce(e.genres,'{}'),e.category,coalesce(e.description,''),e.series_name,e.season_start,e.season_end,e.status,coalesce(e.is_published,false),e.source_url,e.verified_at,e.image_url,e.image_alt,e.image_credit,e.image_license,e.image_license_url,e.image_source_url,e.image_permission,coalesce(e.related_article_ids,'{}'))
 ON CONFLICT(identity_key) DO UPDATE SET name=EXCLUDED.name,artists=EXCLUDED.artists,genres=EXCLUDED.genres,category=EXCLUDED.category,description=EXCLUDED.description,series_name=EXCLUDED.series_name,season_start=EXCLUDED.season_start,season_end=EXCLUDED.season_end,status=EXCLUDED.status,is_published=EXCLUDED.is_published,source_url=EXCLUDED.source_url,verified_at=EXCLUDED.verified_at,image_url=EXCLUDED.image_url,image_alt=EXCLUDED.image_alt,image_credit=EXCLUDED.image_credit,image_license=EXCLUDED.image_license,image_license_url=EXCLUDED.image_license_url,image_source_url=EXCLUDED.image_source_url,image_permission=EXCLUDED.image_permission,related_article_ids=EXCLUDED.related_article_ids,updated_at=now()
 RETURNING id INTO saved_id;
 -- Recinto can change on an official rescheduling; persist the new location.
 UPDATE public.agenda_events SET venue_id=e.venue_id WHERE id=saved_id;
 FOR item IN SELECT value FROM jsonb_array_elements(payload->'occurrences') LOOP
  SELECT * INTO o FROM jsonb_populate_record(NULL::public.agenda_occurrences,item);
  SELECT to_jsonb(a) INTO prior FROM public.agenda_occurrences a WHERE a.event_id=saved_id AND source_key=o.source_key;
  IF prior IS NOT NULL AND (prior->>'local_date' IS DISTINCT FROM o.local_date::text OR prior->>'local_time' IS DISTINCT FROM o.local_time::text OR prior->>'status' IS DISTINCT FROM o.status OR prior->>'price_min' IS DISTINCT FROM o.price_min::text OR prior->>'price_max' IS DISTINCT FROM o.price_max::text OR prior->>'ticket_url' IS DISTINCT FROM o.ticket_url OR prior->>'currency' IS DISTINCT FROM o.currency OR prior->>'sales_status' IS DISTINCT FROM coalesce(o.sales_status,'unknown') OR prior->>'fees_included' IS DISTINCT FROM o.fees_included::text OR prior->'artists' IS DISTINCT FROM to_jsonb(coalesce(o.artists,'{}'::text[]))) THEN
   INSERT INTO public.agenda_changes(event_id,source_url,changes,kind) VALUES(saved_id,o.source_url,jsonb_build_object('before',prior,'after',item),'occurrence'); END IF;
  INSERT INTO public.agenda_occurrences(event_id,source_key,local_date,local_time,time_zone,start_at,end_at,status,artists,price_min,price_max,currency,fees_included,ticket_url,seller,sales_status,source_url,verified_at)
  VALUES(saved_id,o.source_key,o.local_date,o.local_time,o.time_zone,o.start_at,o.end_at,o.status,coalesce(o.artists,'{}'),o.price_min,o.price_max,o.currency,o.fees_included,o.ticket_url,o.seller,coalesce(o.sales_status,'unknown'),o.source_url,o.verified_at)
  ON CONFLICT(event_id,source_key) DO UPDATE SET local_date=EXCLUDED.local_date,local_time=EXCLUDED.local_time,time_zone=EXCLUDED.time_zone,start_at=EXCLUDED.start_at,end_at=EXCLUDED.end_at,status=EXCLUDED.status,artists=EXCLUDED.artists,price_min=EXCLUDED.price_min,price_max=EXCLUDED.price_max,currency=EXCLUDED.currency,fees_included=EXCLUDED.fees_included,ticket_url=EXCLUDED.ticket_url,seller=EXCLUDED.seller,sales_status=EXCLUDED.sales_status,source_url=EXCLUDED.source_url,verified_at=EXCLUDED.verified_at;
 END LOOP;
 UPDATE public.agenda_events SET status=(SELECT CASE WHEN count(DISTINCT status)=1 THEN min(status) ELSE 'confirmed' END FROM public.agenda_occurrences WHERE event_id=saved_id) WHERE id=saved_id;
 SELECT to_jsonb(a) INTO prior FROM public.agenda_events a WHERE id=saved_id;
 IF event_prior IS NOT NULL AND (event_prior->>'status' IS DISTINCT FROM prior->>'status' OR event_prior->>'venue_id' IS DISTINCT FROM prior->>'venue_id' OR event_prior->>'name' IS DISTINCT FROM prior->>'name' OR event_prior->'artists' IS DISTINCT FROM prior->'artists' OR event_prior->>'season_start' IS DISTINCT FROM prior->>'season_start' OR event_prior->>'season_end' IS DISTINCT FROM prior->>'season_end') THEN
  INSERT INTO public.agenda_changes(event_id,source_url,changes,kind) VALUES(saved_id,e.source_url,jsonb_build_object('before',event_prior,'after',prior),'event'); END IF;
 RETURN saved_id;
END;
$fn$;
REVOKE ALL ON FUNCTION public.agenda_save_event(jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.agenda_save_event(jsonb) TO authenticated,service_role;

DO $policies$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['agenda_cities','agenda_venues','agenda_sources','agenda_events','agenda_occurrences','agenda_changes','agenda_checks','agenda_source_pages'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  EXECUTE format('GRANT ALL ON public.%I TO service_role',t);
  EXECUTE format('GRANT SELECT,INSERT,UPDATE,DELETE ON public.%I TO authenticated',t);
  IF NOT EXISTS(SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename=t AND policyname='Agenda administrators') THEN
   EXECUTE format('CREATE POLICY "Agenda administrators" ON public.%I FOR ALL TO authenticated USING(public.has_role(auth.uid(),''admin'')) WITH CHECK(public.has_role(auth.uid(),''admin''))',t);
  END IF;
 END LOOP;
END $policies$;
-- Only public events and their public geography are readable anonymously.
GRANT SELECT ON public.agenda_cities,public.agenda_venues,public.agenda_events,public.agenda_occurrences TO anon;
DROP POLICY IF EXISTS "Agenda public cities" ON public.agenda_cities;
CREATE POLICY "Agenda public cities" ON public.agenda_cities FOR SELECT TO anon,authenticated USING(true);
DROP POLICY IF EXISTS "Agenda public venues" ON public.agenda_venues;
CREATE POLICY "Agenda public venues" ON public.agenda_venues FOR SELECT TO anon,authenticated USING(is_verified);
DROP POLICY IF EXISTS "Agenda public events" ON public.agenda_events;
CREATE POLICY "Agenda public events" ON public.agenda_events FOR SELECT TO anon,authenticated USING(is_published);
DROP POLICY IF EXISTS "Agenda public functions" ON public.agenda_occurrences;
CREATE POLICY "Agenda public functions" ON public.agenda_occurrences FOR SELECT TO anon,authenticated USING(EXISTS(SELECT 1 FROM public.agenda_events e WHERE e.id=event_id AND e.is_published));

CREATE OR REPLACE FUNCTION public.agenda_search_events(filters jsonb DEFAULT '{}'::jsonb)
RETURNS SETOF jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $query$
 SELECT jsonb_build_object('event',to_jsonb(e),'venue',to_jsonb(v),'city',to_jsonb(c),'occurrences',occ.items)
 FROM public.agenda_events e
 JOIN public.agenda_venues v ON v.id=e.venue_id
 JOIN public.agenda_cities c ON c.id=v.city_id
 JOIN LATERAL (
  SELECT jsonb_agg(to_jsonb(o) ORDER BY o.local_date,o.local_time) AS items,min(o.local_date) AS first_date
  FROM public.agenda_occurrences o WHERE o.event_id=e.id
   AND (CASE WHEN filters->>'from' IS NOT NULL THEN coalesce(e.season_end,o.local_date) >= (filters->>'from')::date ELSE coalesce(e.season_end,o.local_date) >= (now() AT TIME ZONE o.time_zone)::date END)
   AND (filters->>'to' IS NULL OR o.local_date <= (filters->>'to')::date)
   AND (NOT coalesce((filters->>'free')::boolean,false) OR (o.price_min=0 AND o.price_max=0))
   AND (NOT coalesce((filters->>'available')::boolean,false) OR o.sales_status='available')
 ) occ ON occ.items IS NOT NULL
 WHERE e.is_published AND v.is_verified
  AND (filters->>'country' IS NULL OR c.country_code=filters->>'country')
  AND (filters->>'region' IS NULL OR c.region=filters->>'region')
  AND (filters->>'city' IS NULL OR c.id=filters->>'city')
  AND (filters->>'venue' IS NULL OR v.id::text=filters->>'venue')
  AND (filters->>'festival' IS NULL OR e.series_name=filters->>'festival')
  AND (filters->>'category' IS NULL OR e.category=filters->>'category')
  AND (filters->>'q' IS NULL OR lower(e.name || ' ' || array_to_string(e.artists,' ') || ' ' || array_to_string(e.genres,' ') || ' ' || v.name || ' ' || c.name || ' ' || c.country_name || ' ' || coalesce(e.series_name,'')) LIKE '%' || lower(replace(replace(filters->>'q','%',''),'_','')) || '%')
 ORDER BY occ.first_date,e.name,e.id
 LIMIT 25 OFFSET least(greatest(coalesce((filters->>'page')::integer,0),0),10000)*25;
$query$;
REVOKE ALL ON FUNCTION public.agenda_search_events(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.agenda_search_events(jsonb) TO anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.agenda_coverage() RETURNS SETOF jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path = '' AS $coverage$
BEGIN
 IF current_user NOT IN ('postgres','service_role') AND NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Acceso editorial requerido'; END IF;
 RETURN QUERY SELECT jsonb_build_object(
  'city_id',c.id,'city',c.name,'country',c.country_code,
  'venues',(SELECT count(*) FROM public.agenda_venues v WHERE v.city_id=c.id),
  'verified_venues',(SELECT count(*) FROM public.agenda_venues v WHERE v.city_id=c.id AND v.is_verified),
  'verified_sources',(SELECT count(*) FROM public.agenda_sources s WHERE s.city_id=c.id AND s.enabled),
  'pending_events',(SELECT count(*) FROM public.agenda_events e JOIN public.agenda_venues v ON v.id=e.venue_id WHERE v.city_id=c.id AND NOT e.is_published),
  'upcoming_events',(SELECT count(DISTINCT e.id) FROM public.agenda_events e JOIN public.agenda_venues v ON v.id=e.venue_id JOIN public.agenda_occurrences o ON o.event_id=e.id WHERE v.city_id=c.id AND e.is_published AND o.status IN ('confirmed','rescheduled') AND coalesce(e.season_end,o.local_date)>=(now() AT TIME ZONE c.time_zone)::date),
  'recent_updates',(SELECT count(*) FROM public.agenda_events e JOIN public.agenda_venues v ON v.id=e.venue_id WHERE v.city_id=c.id AND e.updated_at>now()-interval '7 days'),
  'valid_ticket_links',(SELECT count(*) FROM public.agenda_occurrences o JOIN public.agenda_events e ON e.id=o.event_id JOIN public.agenda_venues v ON v.id=e.venue_id WHERE v.city_id=c.id AND o.ticket_check_result='ok' AND o.local_date>=(now() AT TIME ZONE c.time_zone)::date),
  'missing_photo',(SELECT count(*) FROM public.agenda_events e JOIN public.agenda_venues v ON v.id=e.venue_id WHERE v.city_id=c.id AND e.image_url IS NULL)
 ) FROM public.agenda_cities c ORDER BY c.priority,c.country_code,c.name;
END;
$coverage$;
REVOKE ALL ON FUNCTION public.agenda_coverage() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.agenda_coverage() TO authenticated,service_role;
COMMIT;
