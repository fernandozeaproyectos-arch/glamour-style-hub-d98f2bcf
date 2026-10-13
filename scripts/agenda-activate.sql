-- Instalación transaccional de agenda y máximo de 50 noticias al día.
BEGIN;
-- Agenda internacional. No publica noticias ni carga eventos ficticios.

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

-- Inventario de investigación, no prueba de cobertura ni programación.

INSERT INTO public.agenda_cities(id,slug,name,region,country_code,country_name,time_zone,priority) VALUES
('mx-ciudad-de-mexico-ciudad-de-mexico','mx-ciudad-de-mexico-ciudad-de-mexico','Ciudad de México','Ciudad de México','MX','México','America/Mexico_City',1),
('mx-jalisco-guadalajara','mx-jalisco-guadalajara','Guadalajara','Jalisco','MX','México','America/Mexico_City',1),
('mx-jalisco-zapopan','mx-jalisco-zapopan','Zapopan','Jalisco','MX','México','America/Mexico_City',1),
('mx-jalisco-puerto-vallarta','mx-jalisco-puerto-vallarta','Puerto Vallarta','Jalisco','MX','México','America/Mexico_City',3),
('mx-jalisco-tlajomulco-de-zuniga','mx-jalisco-tlajomulco-de-zuniga','Tlajomulco de Zúñiga','Jalisco','MX','México','America/Mexico_City',3),
('mx-nuevo-leon-monterrey','mx-nuevo-leon-monterrey','Monterrey','Nuevo León','MX','México','America/Monterrey',1),
('mx-nuevo-leon-san-pedro-garza-garcia','mx-nuevo-leon-san-pedro-garza-garcia','San Pedro Garza García','Nuevo León','MX','México','America/Monterrey',3),
('mx-puebla-puebla','mx-puebla-puebla','Puebla','Puebla','MX','México','America/Mexico_City',3),
('mx-queretaro-queretaro','mx-queretaro-queretaro','Querétaro','Querétaro','MX','México','America/Mexico_City',3),
('mx-guanajuato-leon','mx-guanajuato-leon','León','Guanajuato','MX','México','America/Mexico_City',3),
('mx-aguascalientes-aguascalientes','mx-aguascalientes-aguascalientes','Aguascalientes','Aguascalientes','MX','México','America/Mexico_City',3),
('mx-san-luis-potosi-san-luis-potosi','mx-san-luis-potosi-san-luis-potosi','San Luis Potosí','San Luis Potosí','MX','México','America/Mexico_City',3),
('mx-michoacan-morelia','mx-michoacan-morelia','Morelia','Michoacán','MX','México','America/Mexico_City',3),
('mx-estado-de-mexico-toluca','mx-estado-de-mexico-toluca','Toluca','Estado de México','MX','México','America/Mexico_City',3),
('mx-hidalgo-pachuca','mx-hidalgo-pachuca','Pachuca','Hidalgo','MX','México','America/Mexico_City',3),
('mx-morelos-cuernavaca','mx-morelos-cuernavaca','Cuernavaca','Morelos','MX','México','America/Mexico_City',3),
('mx-yucatan-merida','mx-yucatan-merida','Mérida','Yucatán','MX','México','America/Merida',3),
('mx-quintana-roo-cancun','mx-quintana-roo-cancun','Cancún','Quintana Roo','MX','México','America/Cancun',3),
('mx-quintana-roo-playa-del-carmen','mx-quintana-roo-playa-del-carmen','Playa del Carmen','Quintana Roo','MX','México','America/Cancun',3),
('mx-quintana-roo-tulum','mx-quintana-roo-tulum','Tulum','Quintana Roo','MX','México','America/Cancun',3),
('mx-baja-california-tijuana','mx-baja-california-tijuana','Tijuana','Baja California','MX','México','America/Tijuana',3),
('mx-baja-california-mexicali','mx-baja-california-mexicali','Mexicali','Baja California','MX','México','America/Tijuana',3),
('mx-baja-california-ensenada','mx-baja-california-ensenada','Ensenada','Baja California','MX','México','America/Tijuana',3),
('mx-sonora-hermosillo','mx-sonora-hermosillo','Hermosillo','Sonora','MX','México','America/Hermosillo',3),
('mx-sinaloa-culiacan','mx-sinaloa-culiacan','Culiacán','Sinaloa','MX','México','America/Mazatlan',3),
('mx-sinaloa-mazatlan','mx-sinaloa-mazatlan','Mazatlán','Sinaloa','MX','México','America/Mazatlan',3),
('mx-chihuahua-chihuahua','mx-chihuahua-chihuahua','Chihuahua','Chihuahua','MX','México','America/Chihuahua',3),
('mx-chihuahua-ciudad-juarez','mx-chihuahua-ciudad-juarez','Ciudad Juárez','Chihuahua','MX','México','America/Ciudad_Juarez',3),
('mx-coahuila-torreon','mx-coahuila-torreon','Torreón','Coahuila','MX','México','America/Monterrey',3),
('mx-coahuila-saltillo','mx-coahuila-saltillo','Saltillo','Coahuila','MX','México','America/Monterrey',3),
('mx-durango-durango','mx-durango-durango','Durango','Durango','MX','México','America/Monterrey',3),
('mx-zacatecas-zacatecas','mx-zacatecas-zacatecas','Zacatecas','Zacatecas','MX','México','America/Mexico_City',3),
('mx-veracruz-veracruz','mx-veracruz-veracruz','Veracruz','Veracruz','MX','México','America/Mexico_City',3),
('mx-veracruz-boca-del-rio','mx-veracruz-boca-del-rio','Boca del Río','Veracruz','MX','México','America/Mexico_City',3),
('mx-veracruz-xalapa','mx-veracruz-xalapa','Xalapa','Veracruz','MX','México','America/Mexico_City',3),
('mx-oaxaca-oaxaca','mx-oaxaca-oaxaca','Oaxaca','Oaxaca','MX','México','America/Mexico_City',3),
('mx-chiapas-tuxtla-gutierrez','mx-chiapas-tuxtla-gutierrez','Tuxtla Gutiérrez','Chiapas','MX','México','America/Mexico_City',3),
('mx-tabasco-villahermosa','mx-tabasco-villahermosa','Villahermosa','Tabasco','MX','México','America/Mexico_City',3),
('mx-guerrero-acapulco','mx-guerrero-acapulco','Acapulco','Guerrero','MX','México','America/Mexico_City',3),
('mx-nayarit-tepic','mx-nayarit-tepic','Tepic','Nayarit','MX','México','America/Mazatlan',3),
('mx-colima-colima','mx-colima-colima','Colima','Colima','MX','México','America/Mexico_City',3),
('us-california-los-angeles','us-california-los-angeles','Los Ángeles','California','US','Estados Unidos','America/Los_Angeles',2),
('us-california-anaheim','us-california-anaheim','Anaheim','California','US','Estados Unidos','America/Los_Angeles',3),
('us-california-san-diego','us-california-san-diego','San Diego','California','US','Estados Unidos','America/Los_Angeles',3),
('us-california-san-francisco','us-california-san-francisco','San Francisco','California','US','Estados Unidos','America/Los_Angeles',3),
('us-california-san-jose','us-california-san-jose','San José','California','US','Estados Unidos','America/Los_Angeles',3),
('us-california-sacramento','us-california-sacramento','Sacramento','California','US','Estados Unidos','America/Los_Angeles',3),
('us-nevada-las-vegas','us-nevada-las-vegas','Las Vegas','Nevada','US','Estados Unidos','America/Los_Angeles',3),
('us-arizona-phoenix','us-arizona-phoenix','Phoenix','Arizona','US','Estados Unidos','America/Phoenix',3),
('us-arizona-tucson','us-arizona-tucson','Tucson','Arizona','US','Estados Unidos','America/Phoenix',3),
('us-nuevo-mexico-albuquerque','us-nuevo-mexico-albuquerque','Albuquerque','Nuevo México','US','Estados Unidos','America/Denver',3),
('us-colorado-denver','us-colorado-denver','Denver','Colorado','US','Estados Unidos','America/Denver',3),
('us-utah-salt-lake-city','us-utah-salt-lake-city','Salt Lake City','Utah','US','Estados Unidos','America/Denver',3),
('us-washington-seattle','us-washington-seattle','Seattle','Washington','US','Estados Unidos','America/Los_Angeles',3),
('us-oregon-portland','us-oregon-portland','Portland','Oregón','US','Estados Unidos','America/Los_Angeles',3),
('us-texas-dallas','us-texas-dallas','Dallas','Texas','US','Estados Unidos','America/Chicago',3),
('us-texas-fort-worth','us-texas-fort-worth','Fort Worth','Texas','US','Estados Unidos','America/Chicago',3),
('us-texas-houston','us-texas-houston','Houston','Texas','US','Estados Unidos','America/Chicago',3),
('us-texas-san-antonio','us-texas-san-antonio','San Antonio','Texas','US','Estados Unidos','America/Chicago',3),
('us-texas-austin','us-texas-austin','Austin','Texas','US','Estados Unidos','America/Chicago',3),
('us-texas-mcallen','us-texas-mcallen','McAllen','Texas','US','Estados Unidos','America/Chicago',3),
('us-texas-laredo','us-texas-laredo','Laredo','Texas','US','Estados Unidos','America/Chicago',3),
('us-texas-el-paso','us-texas-el-paso','El Paso','Texas','US','Estados Unidos','America/Denver',3),
('us-florida-miami','us-florida-miami','Miami','Florida','US','Estados Unidos','America/New_York',2),
('us-florida-fort-lauderdale','us-florida-fort-lauderdale','Fort Lauderdale','Florida','US','Estados Unidos','America/New_York',3),
('us-florida-orlando','us-florida-orlando','Orlando','Florida','US','Estados Unidos','America/New_York',3),
('us-florida-tampa','us-florida-tampa','Tampa','Florida','US','Estados Unidos','America/New_York',3),
('us-florida-jacksonville','us-florida-jacksonville','Jacksonville','Florida','US','Estados Unidos','America/New_York',3),
('us-georgia-atlanta','us-georgia-atlanta','Atlanta','Georgia','US','Estados Unidos','America/New_York',3),
('us-tennessee-nashville','us-tennessee-nashville','Nashville','Tennessee','US','Estados Unidos','America/Chicago',3),
('us-illinois-chicago','us-illinois-chicago','Chicago','Illinois','US','Estados Unidos','America/Chicago',3),
('us-michigan-detroit','us-michigan-detroit','Detroit','Michigan','US','Estados Unidos','America/Detroit',3),
('us-nueva-york-nueva-york','us-nueva-york-nueva-york','Nueva York','Nueva York','US','Estados Unidos','America/New_York',3),
('us-nueva-jersey-newark','us-nueva-jersey-newark','Newark','Nueva Jersey','US','Estados Unidos','America/New_York',3),
('us-massachusetts-boston','us-massachusetts-boston','Boston','Massachusetts','US','Estados Unidos','America/New_York',3),
('us-pensilvania-filadelfia','us-pensilvania-filadelfia','Filadelfia','Pensilvania','US','Estados Unidos','America/New_York',3),
('us-distrito-de-columbia-washington-d-c','us-distrito-de-columbia-washington-d-c','Washington D. C.','Distrito de Columbia','US','Estados Unidos','America/New_York',3),
('us-carolina-del-norte-charlotte','us-carolina-del-norte-charlotte','Charlotte','Carolina del Norte','US','Estados Unidos','America/New_York',3),
('us-luisiana-nueva-orleans','us-luisiana-nueva-orleans','Nueva Orleans','Luisiana','US','Estados Unidos','America/Chicago',3),
('co-bogota-d-c-bogota','co-bogota-d-c-bogota','Bogotá','Bogotá D. C.','CO','Colombia','America/Bogota',2),
('co-antioquia-medellin','co-antioquia-medellin','Medellín','Antioquia','CO','Colombia','America/Bogota',3),
('co-valle-del-cauca-cali','co-valle-del-cauca-cali','Cali','Valle del Cauca','CO','Colombia','America/Bogota',3),
('co-atlantico-barranquilla','co-atlantico-barranquilla','Barranquilla','Atlántico','CO','Colombia','America/Bogota',3),
('co-bolivar-cartagena','co-bolivar-cartagena','Cartagena','Bolívar','CO','Colombia','America/Bogota',3),
('co-santander-bucaramanga','co-santander-bucaramanga','Bucaramanga','Santander','CO','Colombia','America/Bogota',3),
('co-risaralda-pereira','co-risaralda-pereira','Pereira','Risaralda','CO','Colombia','America/Bogota',3),
('ar-buenos-aires-buenos-aires','ar-buenos-aires-buenos-aires','Buenos Aires','Buenos Aires','AR','Argentina','America/Argentina/Buenos_Aires',2),
('ar-buenos-aires-mar-del-plata','ar-buenos-aires-mar-del-plata','Mar del Plata','Buenos Aires','AR','Argentina','America/Argentina/Buenos_Aires',3),
('ar-cordoba-cordoba','ar-cordoba-cordoba','Córdoba','Córdoba','AR','Argentina','America/Argentina/Cordoba',3),
('ar-santa-fe-rosario','ar-santa-fe-rosario','Rosario','Santa Fe','AR','Argentina','America/Argentina/Cordoba',3),
('ar-mendoza-mendoza','ar-mendoza-mendoza','Mendoza','Mendoza','AR','Argentina','America/Argentina/Mendoza',3),
('cl-region-metropolitana-santiago','cl-region-metropolitana-santiago','Santiago','Región Metropolitana','CL','Chile','America/Santiago',2),
('cl-valparaiso-vina-del-mar','cl-valparaiso-vina-del-mar','Viña del Mar','Valparaíso','CL','Chile','America/Santiago',3),
('cl-valparaiso-valparaiso','cl-valparaiso-valparaiso','Valparaíso','Valparaíso','CL','Chile','America/Santiago',3),
('cl-biobio-concepcion','cl-biobio-concepcion','Concepción','Biobío','CL','Chile','America/Santiago',3),
('pe-lima-lima','pe-lima-lima','Lima','Lima','PE','Perú','America/Lima',2),
('pe-arequipa-arequipa','pe-arequipa-arequipa','Arequipa','Arequipa','PE','Perú','America/Lima',3),
('pe-la-libertad-trujillo','pe-la-libertad-trujillo','Trujillo','La Libertad','PE','Perú','America/Lima',3),
('pe-cusco-cusco','pe-cusco-cusco','Cusco','Cusco','PE','Perú','America/Lima',3),
('ec-pichincha-quito','ec-pichincha-quito','Quito','Pichincha','EC','Ecuador','America/Guayaquil',3),
('ec-guayas-guayaquil','ec-guayas-guayaquil','Guayaquil','Guayas','EC','Ecuador','America/Guayaquil',3),
('ec-azuay-cuenca','ec-azuay-cuenca','Cuenca','Azuay','EC','Ecuador','America/Guayaquil',3),
('br-sao-paulo-sao-paulo','br-sao-paulo-sao-paulo','São Paulo','São Paulo','BR','Brasil','America/Sao_Paulo',3),
('br-rio-de-janeiro-rio-de-janeiro','br-rio-de-janeiro-rio-de-janeiro','Río de Janeiro','Río de Janeiro','BR','Brasil','America/Sao_Paulo',3),
('br-minas-gerais-belo-horizonte','br-minas-gerais-belo-horizonte','Belo Horizonte','Minas Gerais','BR','Brasil','America/Sao_Paulo',3),
('br-parana-curitiba','br-parana-curitiba','Curitiba','Paraná','BR','Brasil','America/Sao_Paulo',3),
('br-rio-grande-do-sul-porto-alegre','br-rio-grande-do-sul-porto-alegre','Porto Alegre','Rio Grande do Sul','BR','Brasil','America/Sao_Paulo',3),
('pa-panama-ciudad-de-panama','pa-panama-ciudad-de-panama','Ciudad de Panamá','Panamá','PA','Panamá','America/Panama',3),
('cr-san-jose-san-jose','cr-san-jose-san-jose','San José','San José','CR','Costa Rica','America/Costa_Rica',3),
('gt-guatemala-ciudad-de-guatemala','gt-guatemala-ciudad-de-guatemala','Ciudad de Guatemala','Guatemala','GT','Guatemala','America/Guatemala',3),
('sv-san-salvador-san-salvador','sv-san-salvador-san-salvador','San Salvador','San Salvador','SV','El Salvador','America/El_Salvador',3),
('hn-francisco-morazan-tegucigalpa','hn-francisco-morazan-tegucigalpa','Tegucigalpa','Francisco Morazán','HN','Honduras','America/Tegucigalpa',3),
('hn-cortes-san-pedro-sula','hn-cortes-san-pedro-sula','San Pedro Sula','Cortés','HN','Honduras','America/Tegucigalpa',3),
('ni-managua-managua','ni-managua-managua','Managua','Managua','NI','Nicaragua','America/Managua',3),
('do-distrito-nacional-santo-domingo','do-distrito-nacional-santo-domingo','Santo Domingo','Distrito Nacional','DO','República Dominicana','America/Santo_Domingo',3),
('do-santiago-santiago-de-los-caballeros','do-santiago-santiago-de-los-caballeros','Santiago de los Caballeros','Santiago','DO','República Dominicana','America/Santo_Domingo',3),
('pr-san-juan-san-juan','pr-san-juan-san-juan','San Juan','San Juan','PR','Puerto Rico','America/Puerto_Rico',3),
('uy-montevideo-montevideo','uy-montevideo-montevideo','Montevideo','Montevideo','UY','Uruguay','America/Montevideo',3),
('py-asuncion-asuncion','py-asuncion-asuncion','Asunción','Asunción','PY','Paraguay','America/Asuncion',3),
('bo-santa-cruz-santa-cruz-de-la-sierra','bo-santa-cruz-santa-cruz-de-la-sierra','Santa Cruz de la Sierra','Santa Cruz','BO','Bolivia','America/La_Paz',3),
('bo-la-paz-la-paz','bo-la-paz-la-paz','La Paz','La Paz','BO','Bolivia','America/La_Paz',3)
ON CONFLICT(id) DO NOTHING;
UPDATE public.agenda_cities SET aliases=(SELECT array_agg(DISTINCT alias) FROM unnest(aliases || ARRAY['Mexico City','CDMX']) alias) WHERE name='Ciudad de México';
UPDATE public.agenda_cities SET aliases=(SELECT array_agg(DISTINCT alias) FROM unnest(aliases || ARRAY['New York','New York City']) alias) WHERE name='Nueva York';
UPDATE public.agenda_cities SET aliases=(SELECT array_agg(DISTINCT alias) FROM unnest(aliases || ARRAY['New Orleans']) alias) WHERE name='Nueva Orleans';
UPDATE public.agenda_cities SET aliases=(SELECT array_agg(DISTINCT alias) FROM unnest(aliases || ARRAY['Philadelphia']) alias) WHERE name='Filadelfia';
UPDATE public.agenda_cities SET aliases=(SELECT array_agg(DISTINCT alias) FROM unnest(aliases || ARRAY['Washington DC','Washington D.C.']) alias) WHERE name='Washington D. C.';
UPDATE public.agenda_cities SET aliases=(SELECT array_agg(DISTINCT alias) FROM unnest(aliases || ARRAY['Panama City']) alias) WHERE name='Ciudad de Panamá';
UPDATE public.agenda_cities SET aliases=(SELECT array_agg(DISTINCT alias) FROM unnest(aliases || ARRAY['Guatemala City']) alias) WHERE name='Ciudad de Guatemala';
UPDATE public.agenda_cities SET aliases=(SELECT array_agg(DISTINCT alias) FROM unnest(aliases || ARRAY['Rio de Janeiro']) alias) WHERE name='Río de Janeiro';
UPDATE public.agenda_cities SET aliases=(SELECT array_agg(DISTINCT alias) FROM unnest(aliases || ARRAY['Cuzco']) alias) WHERE name='Cusco';
INSERT INTO public.agenda_venues(slug,name,city_id,is_verified) VALUES
('mx-auditorio-telmex','Auditorio Telmex','mx-jalisco-zapopan',false),
('mx-conjunto-santander-de-artes-escenicas','Conjunto Santander de Artes Escénicas','mx-jalisco-zapopan',false),
('mx-palcco','PALCCO','mx-jalisco-zapopan',false),
('mx-estadio-akron','Estadio Akron','mx-jalisco-zapopan',false),
('mx-teatro-diana','Teatro Diana','mx-jalisco-guadalajara',false),
('mx-teatro-degollado','Teatro Degollado','mx-jalisco-guadalajara',false),
('mx-teatro-galerias','Teatro Galerías','mx-jalisco-guadalajara',false),
('mx-foro-independencia','Foro Independencia','mx-jalisco-guadalajara',false),
('mx-c3-stage','C3 Stage','mx-jalisco-guadalajara',false),
('mx-expo-guadalajara','Expo Guadalajara','mx-jalisco-guadalajara',false),
('mx-estadio-jalisco','Estadio Jalisco','mx-jalisco-guadalajara',false),
('mx-guanamor-teatro-studio','Guanamor Teatro Studio','mx-jalisco-guadalajara',false),
('mx-calle-2','Calle 2','mx-jalisco-guadalajara',false),
('mx-auditorio-benito-juarez','Auditorio Benito Juárez','mx-jalisco-guadalajara',false),
('mx-palenque-de-las-fiestas-de-octubre','Palenque de las Fiestas de Octubre','mx-jalisco-guadalajara',false),
('mx-arena-guadalajara','Arena Guadalajara','mx-jalisco-guadalajara',false),
('mx-estadio-panamericano','Estadio Panamericano','mx-jalisco-guadalajara',false),
('mx-coliseo-gnp','Coliseo GNP','mx-jalisco-guadalajara',false),
('mx-arena-vfg','Arena VFG','mx-jalisco-tlajomulco-de-zuniga',false),
('mx-auditorio-nacional','Auditorio Nacional','mx-ciudad-de-mexico-ciudad-de-mexico',false),
('mx-palacio-de-los-deportes','Palacio de los Deportes','mx-ciudad-de-mexico-ciudad-de-mexico',false),
('mx-arena-cdmx','Arena CDMX','mx-ciudad-de-mexico-ciudad-de-mexico',false),
('mx-estadio-gnp-seguros','Estadio GNP Seguros','mx-ciudad-de-mexico-ciudad-de-mexico',false),
('mx-teatro-metropolitan','Teatro Metropólitan','mx-ciudad-de-mexico-ciudad-de-mexico',false),
('mx-teatro-de-la-ciudad-esperanza-iris','Teatro de la Ciudad Esperanza Iris','mx-ciudad-de-mexico-ciudad-de-mexico',false),
('mx-foro-indie-rocks!','Foro Indie Rocks!','mx-ciudad-de-mexico-ciudad-de-mexico',false),
('mx-pepsi-center-wtc','Pepsi Center WTC','mx-ciudad-de-mexico-ciudad-de-mexico',false),
('mx-arena-monterrey','Arena Monterrey','mx-nuevo-leon-monterrey',false),
('mx-auditorio-citibanamex','Auditorio Citibanamex','mx-nuevo-leon-monterrey',false),
('mx-auditorio-pabellon-m','Auditorio Pabellón M','mx-nuevo-leon-monterrey',false),
('mx-teatro-de-la-ciudad','Teatro de la Ciudad','mx-nuevo-leon-monterrey',false),
('mx-parque-fundidora','Parque Fundidora','mx-nuevo-leon-monterrey',false),
('us-cryptocom-arena','Crypto.com Arena','us-california-los-angeles',false),
('us-hollywood-bowl','Hollywood Bowl','us-california-los-angeles',false),
('us-the-greek-theatre','The Greek Theatre','us-california-los-angeles',false),
('us-the-wiltern','The Wiltern','us-california-los-angeles',false),
('us-kaseya-center','Kaseya Center','us-florida-miami',false),
('us-adrienne-arsht-center','Adrienne Arsht Center','us-florida-miami',false),
('us-madison-square-garden','Madison Square Garden','us-nueva-york-nueva-york',false),
('us-radio-city-music-hall','Radio City Music Hall','us-nueva-york-nueva-york',false),
('us-beacon-theatre','Beacon Theatre','us-nueva-york-nueva-york',false),
('us-toyota-center','Toyota Center','us-texas-houston',false),
('us-smart-financial-centre','Smart Financial Centre','us-texas-houston',false),
('us-american-airlines-center','American Airlines Center','us-texas-dallas',false),
('us-the-factory-in-deep-ellum','The Factory in Deep Ellum','us-texas-dallas',false),
('us-t-mobile-arena','T-Mobile Arena','us-nevada-las-vegas',false),
('us-sphere','Sphere','us-nevada-las-vegas',false),
('us-united-center','United Center','us-illinois-chicago',false),
('us-aragon-ballroom','Aragon Ballroom','us-illinois-chicago',false),
('co-movistar-arena','Movistar Arena','co-bogota-d-c-bogota',false),
('co-teatro-mayor-julio-mario-santo-domingo','Teatro Mayor Julio Mario Santo Domingo','co-bogota-d-c-bogota',false),
('co-coliseo-medplus','Coliseo MedPlus','co-bogota-d-c-bogota',false),
('co-plaza-mayor','Plaza Mayor','co-antioquia-medellin',false),
('co-teatro-metropolitano','Teatro Metropolitano','co-antioquia-medellin',false),
('ar-movistar-arena','Movistar Arena','ar-buenos-aires-buenos-aires',false),
('ar-teatro-colon','Teatro Colón','ar-buenos-aires-buenos-aires',false),
('ar-luna-park','Luna Park','ar-buenos-aires-buenos-aires',false),
('cl-movistar-arena','Movistar Arena','cl-region-metropolitana-santiago',false),
('cl-teatro-municipal-de-santiago','Teatro Municipal de Santiago','cl-region-metropolitana-santiago',false),
('pe-estadio-nacional','Estadio Nacional','pe-lima-lima',false),
('pe-gran-teatro-nacional','Gran Teatro Nacional','pe-lima-lima',false)
ON CONFLICT(slug) DO NOTHING;
-- Auditorio Nacional: datos públicos y robots comprobados. Otras fuentes quedan pendientes.
INSERT INTO public.agenda_sources(name,url,city_id,format,enabled,permission_note,verified_at) VALUES
('Auditorio Nacional','https://www.auditorio.com.mx/','mx-ciudad-de-mexico-ciudad-de-mexico','jsonld',true,'Consulta de hechos de cartelera pública autorizada por el propietario. HTTP 200 y robots.txt comprobados el 13/10/2026; no copiar textos ni fotografías. Respetar cambios de condiciones.', '2026-10-13T00:00:00Z'),
('OCESA','https://www.ocesa.com.mx/',NULL,'jsonld',false,NULL,NULL),
('Ticketmaster México','https://app.ticketmaster.com/discovery/v2/events.json?countryCode=MX',NULL,'ticketmaster',false,NULL,NULL),
('Ticketmaster Estados Unidos','https://app.ticketmaster.com/discovery/v2/events.json?countryCode=US',NULL,'ticketmaster',false,NULL,NULL)
ON CONFLICT(url) DO NOTHING;

-- Piloto real: datos comprobados el 13 de octubre de 2026. No noticias.
-- Requiere agenda-install.sql y agenda-inventory.sql.

UPDATE public.agenda_venues SET address='Avenida Paseo de la Reforma 50, Polanco, V Sección, C.P. 11560, Alcaldía Miguel Hidalgo, Ciudad de México',website='https://www.auditorio.com.mx/',kind='auditorium',verified_at='2026-10-13T19:24:44.291Z'::timestamptz,is_verified=true WHERE slug='mx-auditorio-nacional';
SELECT public.agenda_save_event(replace('{"event":{"slug":"hombres-g-fb163f75","identity_key":"https://www.auditorio.com.mx/cartelera/2026/octubre/hombres-g.html|__VENUE_ID__|hombres g","source_id":null,"venue_id":"__VENUE_ID__","name":"Hombres G","artists":[],"genres":[],"category":"concert","description":"Hombres G en Auditorio Nacional, Ciudad de México. Consulta las fechas y funciones verificadas, así como los enlaces oficiales disponibles para este espectáculo. La información de programación procede de la fuente oficial indicada en esta ficha.","series_name":null,"season_start":null,"season_end":null,"status":"confirmed","is_published":true,"source_url":"https://www.auditorio.com.mx/cartelera/2026/octubre/hombres-g.html","verified_at":"2026-10-13T19:24:44.293Z","image_url":null,"image_alt":null,"image_credit":null,"image_license":null,"image_license_url":null,"image_source_url":null,"image_permission":null,"related_article_ids":[]},"occurrences":[{"source_key":"hombres g|2026-10-13","local_date":"2026-10-13","local_time":null,"time_zone":"America/Mexico_City","start_at":null,"end_at":null,"status":"confirmed","artists":[],"price_min":null,"price_max":null,"currency":null,"fees_included":null,"ticket_url":null,"seller":null,"sales_status":"unknown","source_url":"https://www.auditorio.com.mx/cartelera/2026/octubre/hombres-g.html","verified_at":"2026-10-13T19:24:44.293Z"},{"source_key":"hombres g|2026-10-16","local_date":"2026-10-16","local_time":null,"time_zone":"America/Mexico_City","start_at":null,"end_at":null,"status":"confirmed","artists":[],"price_min":null,"price_max":null,"currency":null,"fees_included":null,"ticket_url":null,"seller":null,"sales_status":"unknown","source_url":"https://www.auditorio.com.mx/cartelera/2026/octubre/hombres-g.html","verified_at":"2026-10-13T19:24:44.293Z"},{"source_key":"hombres g|2026-10-18","local_date":"2026-10-18","local_time":null,"time_zone":"America/Mexico_City","start_at":null,"end_at":null,"status":"confirmed","artists":[],"price_min":null,"price_max":null,"currency":null,"fees_included":null,"ticket_url":null,"seller":null,"sales_status":"unknown","source_url":"https://www.auditorio.com.mx/cartelera/2026/octubre/hombres-g.html","verified_at":"2026-10-13T19:24:44.293Z"}]}','__VENUE_ID__',v.id::text)::jsonb) FROM public.agenda_venues v WHERE slug='mx-auditorio-nacional';
SELECT public.agenda_save_event(replace('{"event":{"slug":"enrique-bunbury-0fd6c32d","identity_key":"https://www.auditorio.com.mx/cartelera/2026/octubre/enrique-bunbury.html|__VENUE_ID__|enrique bunbury","source_id":null,"venue_id":"__VENUE_ID__","name":"Enrique Bunbury","artists":[],"genres":[],"category":"concert","description":"Enrique Bunbury en Auditorio Nacional, Ciudad de México. Consulta las fechas y funciones verificadas, así como los enlaces oficiales disponibles para este espectáculo. La información de programación procede de la fuente oficial indicada en esta ficha.","series_name":null,"season_start":null,"season_end":null,"status":"confirmed","is_published":true,"source_url":"https://www.auditorio.com.mx/cartelera/2026/octubre/enrique-bunbury.html","verified_at":"2026-10-13T19:24:44.310Z","image_url":null,"image_alt":null,"image_credit":null,"image_license":null,"image_license_url":null,"image_source_url":null,"image_permission":null,"related_article_ids":[]},"occurrences":[{"source_key":"enrique bunbury|2026-10-15","local_date":"2026-10-15","local_time":null,"time_zone":"America/Mexico_City","start_at":null,"end_at":null,"status":"confirmed","artists":[],"price_min":null,"price_max":null,"currency":null,"fees_included":null,"ticket_url":null,"seller":null,"sales_status":"unknown","source_url":"https://www.auditorio.com.mx/cartelera/2026/octubre/enrique-bunbury.html","verified_at":"2026-10-13T19:24:44.310Z"},{"source_key":"enrique bunbury|2026-10-17","local_date":"2026-10-17","local_time":null,"time_zone":"America/Mexico_City","start_at":null,"end_at":null,"status":"confirmed","artists":[],"price_min":null,"price_max":null,"currency":null,"fees_included":null,"ticket_url":null,"seller":null,"sales_status":"unknown","source_url":"https://www.auditorio.com.mx/cartelera/2026/octubre/enrique-bunbury.html","verified_at":"2026-10-13T19:24:44.310Z"},{"source_key":"enrique bunbury|2026-10-19","local_date":"2026-10-19","local_time":null,"time_zone":"America/Mexico_City","start_at":null,"end_at":null,"status":"confirmed","artists":[],"price_min":null,"price_max":null,"currency":null,"fees_included":null,"ticket_url":null,"seller":null,"sales_status":"unknown","source_url":"https://www.auditorio.com.mx/cartelera/2026/octubre/enrique-bunbury.html","verified_at":"2026-10-13T19:24:44.310Z"}]}','__VENUE_ID__',v.id::text)::jsonb) FROM public.agenda_venues v WHERE slug='mx-auditorio-nacional';

-- Límite global de 50 nuevas publicaciones por día de America/Bogota.
-- Ejecutar una vez en Cloud → SQL editor. No modifica artículos históricos.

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

SELECT id,name,is_published FROM public.agenda_events ORDER BY name;
COMMIT;
