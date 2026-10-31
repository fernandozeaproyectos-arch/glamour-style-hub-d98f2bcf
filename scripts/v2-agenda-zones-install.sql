-- AGENDA INTERNACIONAL: inventario completo, búsqueda de fuentes y cobertura por recinto.
-- Ejecutar completo en el SQL Editor del proyecto 2.0. No borra eventos ni cambia cron/news/Instagram.
-- Los sitios proceden de metadata pública de identidad; se validarán como fuentes al leerlos.
BEGIN;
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

-- One original photograph per event. Existing repetitions remain until a verified replacement is ready.
CREATE OR REPLACE FUNCTION public.ge_agenda_url_decode(raw text)
RETURNS text LANGUAGE plpgsql IMMUTABLE SET search_path=public,pg_temp AS $$
DECLARE piece text; bytes bytea:=''::bytea;
BEGIN
 FOR piece IN SELECT (regexp_matches(raw,'%[0-9A-Fa-f]{2}|.','g'))[1] LOOP
  bytes:=bytes || CASE WHEN length(piece)=3 AND left(piece,1)='%' THEN decode(substr(piece,2),'hex') ELSE convert_to(piece,'UTF8') END;
 END LOOP;
 RETURN convert_from(bytes,'UTF8');
EXCEPTION WHEN others THEN RETURN raw;
END $$;
CREATE OR REPLACE FUNCTION public.ge_agenda_image_key(raw text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path=public,pg_temp AS $$
 SELECT CASE WHEN raw ~* '^https://upload\.wikimedia\.org/wikipedia/commons/(thumb/)?[a-f0-9]/[a-f0-9]{2}/' THEN
 'commons:' || lower(replace(regexp_replace(normalize(public.ge_agenda_url_decode(substring(raw from '(?i)^https://upload\.wikimedia\.org/wikipedia/commons/(?:thumb/)?[a-f0-9]/[a-f0-9]{2}/([^/?#]+)')),NFC),'[ _-]*\(?cropped\)?(\.[^.]+)$','\1','i'),' ','_'))
 ELSE 'url:' || split_part(split_part(raw,'#',1),'?',1) || coalesce((
 SELECT '?'||string_agg(param,'&' ORDER BY split_part(param,'=',1),param)
 FROM unnest(string_to_array(CASE WHEN position('?' IN split_part(raw,'#',1))>0 THEN substr(split_part(raw,'#',1),position('?' IN split_part(raw,'#',1))+1) ELSE '' END,'&')) param
 WHERE param<>'' AND split_part(param,'=',1)!~*'^(utm_.*|fbclid|w|h|width|height|quality|q|fit|auto|format|fm|crop|dpr)$'
),'') END;
$$;
CREATE TABLE IF NOT EXISTS public.ge_agenda_cover_registry (
 asset_key text PRIMARY KEY,event_key text NOT NULL UNIQUE,event_id uuid UNIQUE REFERENCES public.ge_events(id) ON DELETE CASCADE,
 reserved_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.ge_agenda_cover_reviews (
 event_id uuid PRIMARY KEY REFERENCES public.ge_events(id) ON DELETE CASCADE,
 reason text NOT NULL,retry_after timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.ge_agenda_cover_registry ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ge_agenda_cover_reviews ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ge_agenda_cover_registry,public.ge_agenda_cover_reviews FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.ge_agenda_cover_registry,public.ge_agenda_cover_reviews TO service_role;
CREATE INDEX IF NOT EXISTS ge_events_image_identity ON public.ge_events(public.ge_agenda_image_key(image_url));
INSERT INTO public.ge_agenda_cover_registry(asset_key,event_key,event_id)
 SELECT DISTINCT ON (public.ge_agenda_image_key(image_url)) public.ge_agenda_image_key(image_url),coalesce(agenda_fingerprint,'legacy:'||id::text),id
 FROM public.ge_events WHERE image_url IS NOT NULL AND image_url<>''
 ORDER BY public.ge_agenda_image_key(image_url),created_at,id
 ON CONFLICT DO NOTHING;
CREATE OR REPLACE FUNCTION public.ge_reserve_agenda_photo(p_event_key text,p_image_url text,p_event_id uuid DEFAULT NULL)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE asset text:=public.ge_agenda_image_key(p_image_url);
BEGIN
 IF p_event_key IS NULL OR p_image_url NOT LIKE 'https://%' THEN RETURN false; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('ge_agenda_cover_unique_v1'));
 IF EXISTS(SELECT 1 FROM public.ge_agenda_cover_registry WHERE asset_key=asset AND event_key=p_event_key) THEN RETURN true; END IF;
 IF EXISTS(SELECT 1 FROM public.ge_agenda_cover_registry WHERE asset_key=asset AND event_key<>p_event_key) THEN RETURN false; END IF;
 IF EXISTS(SELECT 1 FROM public.ge_events WHERE public.ge_agenda_image_key(image_url)=asset AND id IS DISTINCT FROM p_event_id) THEN RETURN false; END IF;
 INSERT INTO public.ge_agenda_cover_registry(asset_key,event_key,event_id) VALUES(asset,p_event_key,p_event_id)
 ON CONFLICT(event_key)DO UPDATE SET asset_key=excluded.asset_key,event_id=coalesce(excluded.event_id,ge_agenda_cover_registry.event_id),reserved_at=clock_timestamp();
 RETURN true;
END $$;
CREATE OR REPLACE FUNCTION public.ge_guard_agenda_cover()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE key text:=coalesce(NEW.agenda_fingerprint,'legacy:'||NEW.id::text);asset text:=public.ge_agenda_image_key(NEW.image_url);
BEGIN
 IF TG_OP='UPDATE' THEN IF OLD.image_url IS NOT DISTINCT FROM NEW.image_url THEN RETURN NEW; END IF; END IF;
 IF NEW.image_url IS NULL OR NEW.image_url NOT LIKE 'https://%' THEN RAISE EXCEPTION 'GE_AGENDA_PHOTO_REQUIRED' USING ERRCODE='23514'; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('ge_agenda_cover_unique_v1'));
 IF EXISTS(SELECT 1 FROM public.ge_events WHERE id<>NEW.id AND public.ge_agenda_image_key(image_url)=asset)
 OR EXISTS(SELECT 1 FROM public.ge_agenda_cover_registry WHERE asset_key=asset AND event_key<>key) THEN
  RAISE EXCEPTION 'GE_AGENDA_COVER_DUPLICATE' USING ERRCODE='23514';
 END IF;
 INSERT INTO public.ge_agenda_cover_registry(asset_key,event_key,event_id) VALUES(asset,key,NEW.id)
 ON CONFLICT(event_key)DO UPDATE SET asset_key=excluded.asset_key,event_id=NEW.id,reserved_at=clock_timestamp();
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS ge_agenda_cover_unique ON public.ge_events;
CREATE TRIGGER ge_agenda_cover_unique AFTER INSERT OR UPDATE OF image_url ON public.ge_events FOR EACH ROW EXECUTE FUNCTION public.ge_guard_agenda_cover();
CREATE OR REPLACE FUNCTION public.ge_agenda_cover_repair_queue(p_limit integer DEFAULT 4)
RETURNS SETOF public.ge_events LANGUAGE sql SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT e.* FROM public.ge_events e
 LEFT JOIN public.ge_agenda_cover_registry r ON r.asset_key=public.ge_agenda_image_key(e.image_url)
 LEFT JOIN public.ge_agenda_cover_reviews q ON q.event_id=e.id
 WHERE (coalesce(e.agenda_visible_until,e.starts_at)>=clock_timestamp())
 AND coalesce(e.agenda_status,'scheduled')='scheduled'
 AND r.event_id IS DISTINCT FROM e.id AND (q.retry_after IS NULL OR q.retry_after<=clock_timestamp())
 AND EXISTS(SELECT 1 FROM public.ge_events other WHERE other.id<>e.id AND public.ge_agenda_image_key(other.image_url)=public.ge_agenda_image_key(e.image_url))
 ORDER BY e.starts_at,e.id LIMIT least(greatest(p_limit,0),8);
$$;
REVOKE ALL ON FUNCTION public.ge_agenda_url_decode(text),public.ge_agenda_image_key(text),public.ge_reserve_agenda_photo(text,text,uuid),public.ge_guard_agenda_cover(),public.ge_agenda_cover_repair_queue(integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ge_agenda_url_decode(text),public.ge_agenda_image_key(text),public.ge_reserve_agenda_photo(text,text,uuid),public.ge_agenda_cover_repair_queue(integer) TO service_role;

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

-- 17 países, 50 ciudades, 304 recintos suministrados; no son verificaciones de cobertura.
INSERT INTO public.ge_agenda_venues(country,country_name,city,name,venue_key,timezone,status) VALUES
('AR','Argentina','Buenos Aires','Estadio Mâs Monumental (River Plate)','estadio mas monumental','America/Argentina/Buenos_Aires','candidate'),
('AR','Argentina','Buenos Aires','Movistar Arena','movistar arena','America/Argentina/Buenos_Aires','candidate'),
('AR','Argentina','Buenos Aires','Teatro Colón','teatro colon','America/Argentina/Buenos_Aires','candidate'),
('AR','Argentina','Buenos Aires','Estadio Vélez Sarsfield','estadio velez sarsfield','America/Argentina/Buenos_Aires','candidate'),
('AR','Argentina','Buenos Aires','Luna Park','luna park','America/Argentina/Buenos_Aires','candidate'),
('AR','Argentina','Buenos Aires','Estadio La Bombonera','estadio la bombonera','America/Argentina/Buenos_Aires','candidate'),
('AR','Argentina','Buenos Aires','Teatro Gran Rex','teatro gran rex','America/Argentina/Buenos_Aires','candidate'),
('AR','Argentina','Buenos Aires','Centro Cultural Kirchner (CCK)','centro cultural kirchner','America/Argentina/Buenos_Aires','candidate'),
('AR','Argentina','Buenos Aires','Predio Ferial La Rural','predio ferial la rural','America/Argentina/Buenos_Aires','candidate'),
('AR','Argentina','Córdoba','Estadio Mario Alberto Kempes','estadio mario alberto kempes','America/Argentina/Buenos_Aires','candidate'),
('AR','Argentina','Córdoba','Plaza de la Música','plaza de la musica','America/Argentina/Buenos_Aires','candidate'),
('AR','Argentina','Córdoba','Quality Espacio','quality espacio','America/Argentina/Buenos_Aires','candidate'),
('AR','Argentina','Córdoba','Teatro del Libertador San Martín','teatro del libertador san martin','America/Argentina/Buenos_Aires','candidate'),
('AR','Argentina','Córdoba','Orfeo Superdomo (inactivo/conversión, reemplazado por Complejo Forja)','orfeo superdomo','America/Argentina/Buenos_Aires','inactive'),
('AR','Argentina','Córdoba','Complejo Forja','complejo forja','America/Argentina/Buenos_Aires','candidate'),
('AR','Argentina','Rosario','Estadio Marcelo Bielsa (Newell''s)','estadio marcelo bielsa','America/Argentina/Buenos_Aires','candidate'),
('AR','Argentina','Rosario','Estadio Gigante de Arroyito (Rosario Central)','estadio gigante de arroyito','America/Argentina/Buenos_Aires','candidate'),
('AR','Argentina','Rosario','Anfiteatro Municipal Humberto de Nito','anfiteatro municipal humberto de nito','America/Argentina/Buenos_Aires','candidate'),
('AR','Argentina','Rosario','Teatro El Círculo','teatro el circulo','America/Argentina/Buenos_Aires','candidate'),
('AR','Argentina','Rosario','Metropolitano Centro de Eventos','metropolitano centro de eventos','America/Argentina/Buenos_Aires','candidate'),
('BO','Bolivia','La Paz','Estadio Hernando Siles','estadio hernando siles','America/La_Paz','candidate'),
('BO','Bolivia','La Paz','Teatro al Aire Libre Jaime Laredo','teatro al aire libre jaime laredo','America/La_Paz','candidate'),
('BO','Bolivia','La Paz','Teatro Municipal Alberto Saavedra Pérez','teatro municipal alberto saavedra perez','America/La_Paz','candidate'),
('BO','Bolivia','La Paz','Campo Ferial Chuquiago Marka','campo ferial chuquiago marka','America/La_Paz','candidate'),
('BO','Bolivia','Santa Cruz de la Sierra','Estadio Ramón Tahuichi Aguilera','estadio ramon tahuichi aguilera','America/La_Paz','candidate'),
('BO','Bolivia','Santa Cruz de la Sierra','Fextou (Fexpocruz)','fextou','America/La_Paz','candidate'),
('BO','Bolivia','Santa Cruz de la Sierra','Teatro René Moreno','teatro rene moreno','America/La_Paz','candidate'),
('BO','Bolivia','Santa Cruz de la Sierra','Sonilum Arena','sonilum arena','America/La_Paz','candidate'),
('BR','Brasil','São Paulo','Allianz Parque','allianz parque','America/Sao_Paulo','candidate'),
('BR','Brasil','São Paulo','Espaço Unimed','espaco unimed','America/Sao_Paulo','candidate'),
('BR','Brasil','São Paulo','Estadio MorumBIS','estadio morumbis','America/Sao_Paulo','candidate'),
('BR','Brasil','São Paulo','Vibra São Paulo','vibra sao paulo','America/Sao_Paulo','candidate'),
('BR','Brasil','São Paulo','Theatro Municipal de São Paulo','theatro municipal de sao paulo','America/Sao_Paulo','candidate'),
('BR','Brasil','São Paulo','Estadio Pacaembú (Mercado Livre Arena Pacaembú)','estadio pacaembu','America/Sao_Paulo','candidate'),
('BR','Brasil','São Paulo','Interlagos (Autódromo)','interlagos','America/Sao_Paulo','candidate'),
('BR','Brasil','São Paulo','Distrito Anhembi','distrito anhembi','America/Sao_Paulo','candidate'),
('BR','Brasil','Río de Janeiro','Estadio Maracaná','estadio maracana','America/Sao_Paulo','candidate'),
('BR','Brasil','Río de Janeiro','Farmasi Arena','farmasi arena','America/Sao_Paulo','candidate'),
('BR','Brasil','Río de Janeiro','Ciudad del Rock (Parque Olímpico)','ciudad del rock','America/Sao_Paulo','candidate'),
('BR','Brasil','Río de Janeiro','Circo Voador','circo voador','America/Sao_Paulo','candidate'),
('BR','Brasil','Río de Janeiro','Theatro Municipal do Rio de Janeiro','theatro municipal do rio de janeiro','America/Sao_Paulo','candidate'),
('BR','Brasil','Río de Janeiro','Estadio Nilton Santos (Engenhão)','estadio nilton santos','America/Sao_Paulo','candidate'),
('BR','Brasil','Río de Janeiro','Vivo Rio','vivo rio','America/Sao_Paulo','candidate'),
('BR','Brasil','Belo Horizonte','Estadio Mineirão','estadio mineirao','America/Sao_Paulo','candidate'),
('BR','Brasil','Belo Horizonte','Arena Hall','arena hall','America/Sao_Paulo','candidate'),
('BR','Brasil','Belo Horizonte','Palacio de las Artes','palacio de las artes','America/Sao_Paulo','candidate'),
('BR','Brasil','Belo Horizonte','Arena MRV','arena mrv','America/Sao_Paulo','candidate'),
('BR','Brasil','Belo Horizonte','BeFly Hall','befly hall','America/Sao_Paulo','candidate'),
('BR','Brasil','Brasilia','Estadio Nacional Mané Garrincha','estadio nacional mane garrincha','America/Sao_Paulo','candidate'),
('BR','Brasil','Brasilia','Centro de Convenciones Ulysses Guimarães','centro de convenciones ulysses guimaraes','America/Sao_Paulo','candidate'),
('BR','Brasil','Brasilia','Arena BRB Nilson Nelson','arena brb nilson nelson','America/Sao_Paulo','candidate'),
('CA','Canadá','Toronto','Rogers Centre','rogers centre','America/Toronto','candidate'),
('CA','Canadá','Toronto','Scotiabank Arena','scotiabank arena','America/Toronto','candidate'),
('CA','Canadá','Toronto','Budweiser Stage','budweiser stage','America/Toronto','candidate'),
('CA','Canadá','Toronto','Massey Hall','massey hall','America/Toronto','candidate'),
('CA','Canadá','Toronto','Roy Thomson Hall','roy thomson hall','America/Toronto','candidate'),
('CA','Canadá','Toronto','History','history','America/Toronto','candidate'),
('CA','Canadá','Toronto','Meridian Hall','meridian hall','America/Toronto','candidate'),
('CA','Canadá','Toronto','Exhibition Place','exhibition place','America/Toronto','candidate'),
('CA','Canadá','Montreal','Estadio Olímpico','estadio olimpico','America/Toronto','candidate'),
('CA','Canadá','Montreal','Bell Centre','bell centre','America/Toronto','candidate'),
('CA','Canadá','Montreal','Place des Arts (Maison Symphonique)','place des arts','America/Toronto','candidate'),
('CA','Canadá','Montreal','MTELUS','mtelus','America/Toronto','candidate'),
('CA','Canadá','Montreal','Parc Jean-Drapeau','parc jean drapeau','America/Toronto','candidate'),
('CA','Canadá','Montreal','Beanfield Theatre','beanfield theatre','America/Toronto','candidate'),
('CA','Canadá','Vancouver','BC Place','bc place','America/Vancouver','candidate'),
('CA','Canadá','Vancouver','Rogers Arena','rogers arena','America/Vancouver','candidate'),
('CA','Canadá','Vancouver','Queen Elizabeth Theatre','queen elizabeth theatre','America/Vancouver','candidate'),
('CA','Canadá','Vancouver','Commodore Ballroom','commodore ballroom','America/Vancouver','candidate'),
('CA','Canadá','Vancouver','PNE Amphitheatre','pne amphitheatre','America/Vancouver','candidate'),
('CL','Chile','Santiago','Estadio Nacional Julio Martínez Prádanos','estadio nacional julio martinez pradanos','America/Santiago','candidate'),
('CL','Chile','Santiago','Movistar Arena Santiago','movistar arena santiago','America/Santiago','candidate'),
('CL','Chile','Santiago','Teatro Caupolicán','teatro caupolican','America/Santiago','candidate'),
('CL','Chile','Santiago','Teatro Municipal de Santiago','teatro municipal de santiago','America/Santiago','candidate'),
('CL','Chile','Santiago','Espacio Riesco','espacio riesco','America/Santiago','candidate'),
('CL','Chile','Santiago','Estadio Bicentenario La Florida','estadio bicentenario la florida','America/Santiago','candidate'),
('CL','Chile','Santiago','Teatro Nescafé de las Artes','teatro nescafe de las artes','America/Santiago','candidate'),
('CL','Chile','Santiago','Club Hípico de Santiago','club hipico de santiago','America/Santiago','candidate'),
('CL','Chile','Viña del Mar','Anfiteatro de la Quinta Vergara','anfiteatro de la quinta vergara','America/Santiago','candidate'),
('CL','Chile','Viña del Mar','Casino de Viña del Mar','casino de vina del mar','America/Santiago','candidate'),
('CL','Chile','Viña del Mar','Valparaíso Sporting Club','valparaiso sporting club','America/Santiago','candidate'),
('CO','Colombia','Bogotá','Estadio Nemesio Camacho El Campín','estadio nemesio camacho el campin','America/Bogota','candidate'),
('CO','Colombia','Bogotá','Coliseo MedPlus','coliseo medplus','America/Bogota','candidate'),
('CO','Colombia','Bogotá','Movistar Arena Bogotá','movistar arena bogota','America/Bogota','candidate'),
('CO','Colombia','Bogotá','Teatro Mayor Julio Mario Santo Domingo','teatro mayor julio mario santo domingo','America/Bogota','candidate'),
('CO','Colombia','Bogotá','Parque Simón Bolívar','parque simon bolivar','America/Bogota','candidate'),
('CO','Colombia','Bogotá','Royal Center','royal center','America/Bogota','candidate'),
('CO','Colombia','Bogotá','Teatro Jorge Eliécer Gaitán','teatro jorge eliecer gaitan','America/Bogota','candidate'),
('CO','Colombia','Bogotá','Corferias','corferias','America/Bogota','candidate'),
('CO','Colombia','Medellín','Estadio Atanasio Girardot','estadio atanasio girardot','America/Bogota','candidate'),
('CO','Colombia','Medellín','La Macarena (Centro de Espectáculos)','la macarena','America/Bogota','candidate'),
('CO','Colombia','Medellín','Teatro Metropolitano de Medellín','teatro metropolitano de medellin','America/Bogota','candidate'),
('CO','Colombia','Medellín','Plaza Mayor','plaza mayor','America/Bogota','candidate'),
('CO','Colombia','Medellín','Parque Norte','parque norte','America/Bogota','candidate'),
('CO','Colombia','Medellín','Teatro Universidad de Medellín','teatro universidad de medellin','America/Bogota','candidate'),
('CO','Colombia','Cartagena de Indias','Centro de Convenciones Julio César Turbay Ayala (Auditorio Getsemaní)','centro de convenciones julio cesar turbay ayala','America/Bogota','candidate'),
('CO','Colombia','Cartagena de Indias','Plaza de Toros de Cartagena','plaza de toros de cartagena','America/Bogota','candidate'),
('CO','Colombia','Cartagena de Indias','Plaza de la Aduana','plaza de la aduana','America/Bogota','candidate'),
('CO','Colombia','Cartagena de Indias','Baluarte de San Francisco Javier','baluarte de san francisco javier','America/Bogota','candidate'),
('CO','Colombia','Cali','Estadio Pascual Guerrero','estadio pascual guerrero','America/Bogota','candidate'),
('CO','Colombia','Cali','Arena Cañaveralejo','arena canaveralejo','America/Bogota','candidate'),
('CO','Colombia','Cali','Teatro Municipal Enrique Buenaventura','teatro municipal enrique buenaventura','America/Bogota','candidate'),
('CO','Colombia','Cali','Centro de Eventos Valle del Pacífico','centro de eventos valle del pacifico','America/Bogota','candidate'),
('CO','Colombia','Cali','Teatro Jorge Isaacs','teatro jorge isaacs','America/Bogota','candidate'),
('CO','Colombia','Barranquilla','Estadio Metropolitano Roberto Meléndez','estadio metropolitano roberto melendez','America/Bogota','candidate'),
('CO','Colombia','Barranquilla','Puerta de Oro (Centro de Eventos)','puerta de oro','America/Bogota','candidate'),
('CO','Colombia','Barranquilla','Teatro Amira de la Rosa','teatro amira de la rosa','America/Bogota','candidate'),
('CO','Colombia','Barranquilla','Estadio Romelio Martínez','estadio romelio martinez','America/Bogota','candidate'),
('CO','Colombia','Barranquilla','Salón Jumbo del Country Club','salon jumbo del country club','America/Bogota','candidate'),
('CR','Costa Rica','San José','Estadio Nacional de Costa Rica','estadio nacional de costa rica','America/Costa_Rica','candidate'),
('CR','Costa Rica','San José','Parque Viva (Anfiteatro Coca-Cola)','parque viva','America/Costa_Rica','candidate'),
('CR','Costa Rica','San José','Teatro Nacional de Costa Rica','teatro nacional de costa rica','America/Costa_Rica','candidate'),
('CR','Costa Rica','San José','Palacio de los Deportes','palacio de los deportes','America/Costa_Rica','candidate'),
('CR','Costa Rica','San José','Centro de Convenciones de Costa Rica','centro de convenciones de costa rica','America/Costa_Rica','candidate'),
('EC','Ecuador','Quito','Estadio Olímpico Atahualpa','estadio olimpico atahualpa','America/Guayaquil','candidate'),
('EC','Ecuador','Quito','Coliseo General Rumiñahui','coliseo general ruminahui','America/Guayaquil','candidate'),
('EC','Ecuador','Quito','Teatro Nacional Sucre','teatro nacional sucre','America/Guayaquil','candidate'),
('EC','Ecuador','Quito','Ágora de la Casa de la Cultura Ecuatoriana','agora de la casa de la cultura ecuatoriana','America/Guayaquil','candidate'),
('EC','Ecuador','Quito','Estadio Rodrigo Paz Delgado (Casa Blanca)','estadio rodrigo paz delgado','America/Guayaquil','candidate'),
('EC','Ecuador','Guayaquil','Estadio Modelo Alberto Spencer','estadio modelo alberto spencer','America/Guayaquil','candidate'),
('EC','Ecuador','Guayaquil','Coliseo Voltaire Paladines Polo','coliseo voltaire paladines polo','America/Guayaquil','candidate'),
('EC','Ecuador','Guayaquil','Teatro Centro de Arte','teatro centro de arte','America/Guayaquil','candidate'),
('EC','Ecuador','Guayaquil','Estadio Monumental Banco Pichincha','estadio monumental banco pichincha','America/Guayaquil','candidate'),
('EC','Ecuador','Guayaquil','Teatro Sánchez Aguilar (Samborondón)','teatro sanchez aguilar','America/Guayaquil','candidate'),
('US','Estados Unidos','Nueva York','Madison Square Garden','madison square garden','America/New_York','candidate'),
('US','Estados Unidos','Nueva York','MetLife Stadium','metlife stadium','America/New_York','candidate'),
('US','Estados Unidos','Nueva York','Barclays Center','barclays center','America/New_York','candidate'),
('US','Estados Unidos','Nueva York','Radio City Music Hall','radio city music hall','America/New_York','candidate'),
('US','Estados Unidos','Nueva York','Carnegie Hall','carnegie hall','America/New_York','candidate'),
('US','Estados Unidos','Nueva York','Lincoln Center','lincoln center','America/New_York','candidate'),
('US','Estados Unidos','Nueva York','Forest Hills Stadium','forest hills stadium','America/New_York','candidate'),
('US','Estados Unidos','Nueva York','Beacon Theatre','beacon theatre','America/New_York','candidate'),
('US','Estados Unidos','Nueva York','Javits Center','javits center','America/New_York','candidate'),
('US','Estados Unidos','Nueva York','Brooklyn Paramount','brooklyn paramount','America/New_York','candidate'),
('US','Estados Unidos','Las Vegas','Allegiant Stadium','allegiant stadium','America/Los_Angeles','candidate'),
('US','Estados Unidos','Las Vegas','T-Mobile Arena','t mobile arena','America/Los_Angeles','candidate'),
('US','Estados Unidos','Las Vegas','Sphere (La Esfera)','sphere','America/Los_Angeles','candidate'),
('US','Estados Unidos','Las Vegas','The Colosseum at Caesars Palace','the colosseum at caesars palace','America/Los_Angeles','candidate'),
('US','Estados Unidos','Las Vegas','Dolby Live at Park MGM','dolby live at park mgm','America/Los_Angeles','candidate'),
('US','Estados Unidos','Las Vegas','MGM Grand Garden Arena','mgm grand garden arena','America/Los_Angeles','candidate'),
('US','Estados Unidos','Las Vegas','Fontainebleau Las Vegas (BleauLive Theater)','fontainebleau las vegas','America/Los_Angeles','candidate'),
('US','Estados Unidos','Las Vegas','Las Vegas Festival Grounds','las vegas festival grounds','America/Los_Angeles','candidate'),
('US','Estados Unidos','Miami','Hard Rock Stadium','hard rock stadium','America/New_York','candidate'),
('US','Estados Unidos','Miami','Kaseya Center','kaseya center','America/New_York','candidate'),
('US','Estados Unidos','Miami','Adrienne Arsht Center','adrienne arsht center','America/New_York','candidate'),
('US','Estados Unidos','Miami','Fillmore Miami Beach','fillmore miami beach','America/New_York','candidate'),
('US','Estados Unidos','Miami','FPL Solar Amphitheater en Bayfront Park','fpl solar amphitheater en bayfront park','America/New_York','candidate'),
('US','Estados Unidos','Miami','Miami Beach Convention Center','miami beach convention center','America/New_York','candidate'),
('US','Estados Unidos','Chicago','Soldier Field','soldier field','America/Chicago','candidate'),
('US','Estados Unidos','Chicago','United Center','united center','America/Chicago','candidate'),
('US','Estados Unidos','Chicago','Huntington Bank Pavilion at Northerly Island','huntington bank pavilion at northerly island','America/Chicago','candidate'),
('US','Estados Unidos','Chicago','The Chicago Theatre','the chicago theatre','America/Chicago','candidate'),
('US','Estados Unidos','Chicago','Aragon Ballroom','aragon ballroom','America/Chicago','candidate'),
('US','Estados Unidos','Chicago','Wintrust Arena','wintrust arena','America/Chicago','candidate'),
('US','Estados Unidos','Chicago','Cadillac Palace Theatre','cadillac palace theatre','America/Chicago','candidate'),
('US','Estados Unidos','Los Ángeles','SoFi Stadium','sofi stadium','America/Los_Angeles','candidate'),
('US','Estados Unidos','Los Ángeles','Crypto.com Arena','crypto com arena','America/Los_Angeles','candidate'),
('US','Estados Unidos','Los Ángeles','Hollywood Bowl','hollywood bowl','America/Los_Angeles','candidate'),
('US','Estados Unidos','Los Ángeles','The Kia Forum','the kia forum','America/Los_Angeles','candidate'),
('US','Estados Unidos','Los Ángeles','Walt Disney Concert Hall','walt disney concert hall','America/Los_Angeles','candidate'),
('US','Estados Unidos','Los Ángeles','Greek Theatre','greek theatre','America/Los_Angeles','candidate'),
('US','Estados Unidos','Los Ángeles','BMO Stadium','bmo stadium','America/Los_Angeles','candidate'),
('US','Estados Unidos','Los Ángeles','Hollywood Palladium','hollywood palladium','America/Los_Angeles','candidate'),
('US','Estados Unidos','Los Ángeles','Peacock Theater','peacock theater','America/Los_Angeles','candidate'),
('US','Estados Unidos','Orlando','Camping World Stadium','camping world stadium','America/New_York','candidate'),
('US','Estados Unidos','Orlando','Kia Center','kia center','America/New_York','candidate'),
('US','Estados Unidos','Orlando','Dr. Phillips Center','dr phillips center','America/New_York','candidate'),
('US','Estados Unidos','Orlando','House of Blues','house of blues','America/New_York','candidate'),
('US','Estados Unidos','Orlando','Hard Rock Live Orlando','hard rock live orlando','America/New_York','candidate'),
('US','Estados Unidos','Orlando','Orange County Convention Center','orange county convention center','America/New_York','candidate'),
('US','Estados Unidos','Atlanta','Mercedes-Benz Stadium','mercedes benz stadium','America/New_York','candidate'),
('US','Estados Unidos','Atlanta','State Farm Arena','state farm arena','America/New_York','candidate'),
('US','Estados Unidos','Atlanta','Fox Theatre','fox theatre','America/New_York','candidate'),
('US','Estados Unidos','Atlanta','Tabernacle','tabernacle','America/New_York','candidate'),
('US','Estados Unidos','Atlanta','Cadence Bank Amphitheatre at Chastain Park','cadence bank amphitheatre at chastain park','America/New_York','candidate'),
('US','Estados Unidos','Atlanta','Coca-Cola Roxy','coca cola roxy','America/New_York','candidate'),
('US','Estados Unidos','San Francisco','Chase Center','chase center','America/Los_Angeles','candidate'),
('US','Estados Unidos','San Francisco','Oracle Park','oracle park','America/Los_Angeles','candidate'),
('US','Estados Unidos','San Francisco','The Fillmore','the fillmore','America/Los_Angeles','candidate'),
('US','Estados Unidos','San Francisco','The Warfield','the warfield','America/Los_Angeles','candidate'),
('US','Estados Unidos','San Francisco','Bill Graham Civic Auditorium','bill graham civic auditorium','America/Los_Angeles','candidate'),
('US','Estados Unidos','San Francisco','SF Masonic Auditorium','sf masonic auditorium','America/Los_Angeles','candidate'),
('US','Estados Unidos','Houston','NRG Stadium','nrg stadium','America/Chicago','candidate'),
('US','Estados Unidos','Houston','Toyota Center','toyota center','America/Chicago','candidate'),
('US','Estados Unidos','Houston','The Cynthia Woods Mitchell Pavilion (The Woodlands)','the cynthia woods mitchell pavilion','America/Chicago','candidate'),
('US','Estados Unidos','Houston','White Oak Music Hall','white oak music hall','America/Chicago','candidate'),
('US','Estados Unidos','Houston','713 Music Hall','713 music hall','America/Chicago','candidate'),
('US','Estados Unidos','Houston','Bayou Music Center','bayou music center','America/Chicago','candidate'),
('US','Estados Unidos','Dallas','AT&T Stadium (Arlington)','at t stadium','America/Chicago','candidate'),
('US','Estados Unidos','Dallas','American Airlines Center','american airlines center','America/Chicago','candidate'),
('US','Estados Unidos','Dallas','Dos Equis Pavilion','dos equis pavilion','America/Chicago','candidate'),
('US','Estados Unidos','Dallas','Toyota Music Factory (Irving)','toyota music factory','America/Chicago','candidate'),
('US','Estados Unidos','Dallas','House of Blues Dallas','house of blues dallas','America/Chicago','candidate'),
('US','Estados Unidos','Dallas','Majestic Theatre','majestic theatre','America/Chicago','candidate'),
('US','Estados Unidos','Boston','Gillette Stadium (Foxborough)','gillette stadium','America/New_York','candidate'),
('US','Estados Unidos','Boston','TD Garden','td garden','America/New_York','candidate'),
('US','Estados Unidos','Boston','MGM Music Hall at Fenway','mgm music hall at fenway','America/New_York','candidate'),
('US','Estados Unidos','Boston','Symphony Hall','symphony hall','America/New_York','candidate'),
('US','Estados Unidos','Boston','Leader Bank Pavilion','leader bank pavilion','America/New_York','candidate'),
('US','Estados Unidos','Boston','Citizens House of Blues','citizens house of blues','America/New_York','candidate'),
('US','Estados Unidos','Washington D.C.','Capital One Arena','capital one arena','America/New_York','candidate'),
('US','Estados Unidos','Washington D.C.','The Anthem','the anthem','America/New_York','candidate'),
('US','Estados Unidos','Washington D.C.','Kennedy Center','kennedy center','America/New_York','candidate'),
('US','Estados Unidos','Washington D.C.','Wolf Trap (Virginia)','wolf trap','America/New_York','candidate'),
('US','Estados Unidos','Washington D.C.','Merriweather Post Pavilion (Maryland)','merriweather post pavilion','America/New_York','candidate'),
('US','Estados Unidos','Washington D.C.','9:30 Club','9 30 club','America/New_York','candidate'),
('US','Estados Unidos','Washington D.C.','Echostage','echostage','America/New_York','candidate'),
('US','Estados Unidos','Seattle','Lumen Field','lumen field','America/Los_Angeles','candidate'),
('US','Estados Unidos','Seattle','Climate Pledge Arena','climate pledge arena','America/Los_Angeles','candidate'),
('US','Estados Unidos','Seattle','Paramount Theatre','paramount theatre','America/Los_Angeles','candidate'),
('US','Estados Unidos','Seattle','Moore Theatre','moore theatre','America/Los_Angeles','candidate'),
('US','Estados Unidos','Seattle','WaMu Theater','wamu theater','America/Los_Angeles','candidate'),
('US','Estados Unidos','Seattle','Showbox SoDo','showbox sodo','America/Los_Angeles','candidate'),
('MX','México','Ciudad de México','Estadio GNP Seguros','estadio gnp seguros','America/Mexico_City','candidate'),
('MX','México','Ciudad de México','Arena CDMX','arena cdmx','America/Mexico_City','candidate'),
('MX','México','Ciudad de México','Auditorio Nacional','auditorio nacional','America/Mexico_City','candidate'),
('MX','México','Ciudad de México','Palacio de los Deportes','palacio de los deportes','America/Mexico_City','candidate'),
('MX','México','Ciudad de México','Teatro Metropólitan','teatro metropolitan','America/Mexico_City','candidate'),
('MX','México','Ciudad de México','Palacio de Bellas Artes','palacio de bellas artes','America/Mexico_City','candidate'),
('MX','México','Ciudad de México','Estadio Azteca','estadio azteca','America/Mexico_City','candidate'),
('MX','México','Ciudad de México','Pepsi Center WTC','pepsi center wtc','America/Mexico_City','candidate'),
('MX','México','Ciudad de México','Teatro de la Ciudad Esperanza Iris','teatro de la ciudad esperanza iris','America/Mexico_City','candidate'),
('MX','México','Ciudad de México','Auditorio BlackBerry','auditorio blackberry','America/Mexico_City','candidate'),
('MX','México','Guadalajara','Coliseo GNP Seguros (Estadio 3 de Marzo)','coliseo gnp seguros','America/Mexico_City','candidate'),
('MX','México','Guadalajara','Arena Guadalajara','arena guadalajara','America/Mexico_City','candidate'),
('MX','México','Guadalajara','Auditorio Telmex','auditorio telmex','America/Mexico_City','candidate'),
('MX','México','Guadalajara','Teatro Diana','teatro diana','America/Mexico_City','candidate'),
('MX','México','Guadalajara','Teatro Degollado','teatro degollado','America/Mexico_City','candidate'),
('MX','México','Guadalajara','Estadio Akron','estadio akron','America/Mexico_City','candidate'),
('MX','México','Guadalajara','Estadio Jalisco','estadio jalisco','America/Mexico_City','candidate'),
('MX','México','Guadalajara','C3 Stage','c3 stage','America/Mexico_City','candidate'),
('MX','México','Guadalajara','Conjunto Santander de las Artes Escénicas','conjunto santander de las artes escenicas','America/Mexico_City','candidate'),
('MX','México','Monterrey','Estadio BBVA','estadio bbva','America/Mexico_City','candidate'),
('MX','México','Monterrey','Estadio Universitario','estadio universitario','America/Mexico_City','candidate'),
('MX','México','Monterrey','Arena Monterrey','arena monterrey','America/Mexico_City','candidate'),
('MX','México','Monterrey','Auditorio Citibanamex','auditorio citibanamex','America/Mexico_City','candidate'),
('MX','México','Monterrey','Parque Fundidora','parque fundidora','America/Mexico_City','candidate'),
('MX','México','Monterrey','Showcenter Complex','showcenter complex','America/Mexico_City','candidate'),
('MX','México','Monterrey','Teatro de la Ciudad','teatro de la ciudad','America/Mexico_City','candidate'),
('MX','México','Cancún','Estadio Andrés Quintana Roo','estadio andres quintana roo','America/Cancun','candidate'),
('MX','México','Cancún','Oasis Arena','oasis arena','America/Cancun','candidate'),
('MX','México','Cancún','Teatro de Cancún','teatro de cancun','America/Cancun','candidate'),
('MX','México','Cancún','Plaza de Toros Cancún','plaza de toros cancun','America/Cancun','candidate'),
('MX','México','Cancún','Estadio Beto Ávila','estadio beto avila','America/Cancun','candidate'),
('MX','México','Mérida','Foro GNP Seguros','foro gnp seguros','America/Mexico_City','candidate'),
('MX','México','Mérida','Teatro Peón Contreras','teatro peon contreras','America/Mexico_City','candidate'),
('MX','México','Mérida','Centro de Convenciones Yucatán Siglo XXI','centro de convenciones yucatan siglo xxi','America/Mexico_City','candidate'),
('MX','México','Mérida','Auditorio La Isla Mérida','auditorio la isla merida','America/Mexico_City','candidate'),
('MX','México','Mérida','Palacio de la Música','palacio de la musica','America/Mexico_City','candidate'),
('MX','México','Puebla','Auditorio GNP Seguros','auditorio gnp seguros','America/Mexico_City','candidate'),
('MX','México','Puebla','Auditorio Metropolitano Puebla','auditorio metropolitano puebla','America/Mexico_City','candidate'),
('MX','México','Puebla','Teatro Principal de Puebla','teatro principal de puebla','America/Mexico_City','candidate'),
('MX','México','Puebla','Centro de Convenciones Puebla','centro de convenciones puebla','America/Mexico_City','candidate'),
('MX','México','Puebla','Complejo Cultural Universitario (CCU BUAP)','complejo cultural universitario','America/Mexico_City','candidate'),
('MX','México','Querétaro','Estadio Corregidora','estadio corregidora','America/Mexico_City','candidate'),
('MX','México','Querétaro','Auditorio Josefa Ortiz de Domínguez','auditorio josefa ortiz de dominguez','America/Mexico_City','candidate'),
('MX','México','Querétaro','Centro de Congresos de Querétaro','centro de congresos de queretaro','America/Mexico_City','candidate'),
('MX','México','Querétaro','Teatro Metropolitano','teatro metropolitano','America/Mexico_City','candidate'),
('MX','México','Querétaro','Plaza de Toros Santa María','plaza de toros santa maria','America/Mexico_City','candidate'),
('PA','Panamá','Ciudad de Panamá','Estadio Rommel Fernández','estadio rommel fernandez','America/Panama','candidate'),
('PA','Panamá','Ciudad de Panamá','Figali Convention Center','figali convention center','America/Panama','candidate'),
('PA','Panamá','Ciudad de Panamá','Amador Convention Center (Panama Convention Center)','amador convention center','America/Panama','candidate'),
('PA','Panamá','Ciudad de Panamá','Teatro Nacional de Panamá','teatro nacional de panama','America/Panama','candidate'),
('PA','Panamá','Ciudad de Panamá','Ateneo de Ciudad del Saber','ateneo de ciudad del saber','America/Panama','candidate'),
('PA','Panamá','Ciudad de Panamá','Teatro Anayansi (Centro de Convenciones ATLAPA)','teatro anayansi','America/Panama','candidate'),
('PY','Paraguay','Asunción','Estadio General Pablo Rojas ("La Nueva Olla")','estadio general pablo rojas','America/Asuncion','candidate'),
('PY','Paraguay','Asunción','Estadio Defensores del Chaco','estadio defensores del chaco','America/Asuncion','candidate'),
('PY','Paraguay','Asunción','SND Arena','snd arena','America/Asuncion','candidate'),
('PY','Paraguay','Asunción','Teatro Municipal Ignacio A. Pane','teatro municipal ignacio a pane','America/Asuncion','candidate'),
('PY','Paraguay','Asunción','Espacio Idesa','espacio idesa','America/Asuncion','candidate'),
('PY','Paraguay','Asunción','Jockey Club del Paraguay','jockey club del paraguay','America/Asuncion','candidate'),
('PY','Paraguay','Asunción','Gran Teatro del Banco Central','gran teatro del banco central','America/Asuncion','candidate'),
('PE','Perú','Lima','Estadio Nacional del Perú','estadio nacional del peru','America/Lima','candidate'),
('PE','Perú','Lima','Estadio Monumental de la U','estadio monumental de la u','America/Lima','candidate'),
('PE','Perú','Lima','Arena 1 (Costa Verde)','arena 1','America/Lima','candidate'),
('PE','Perú','Lima','Gran Teatro Nacional del Perú','gran teatro nacional del peru','America/Lima','candidate'),
('PE','Perú','Lima','Anfiteatro del Parque de la Exposición','anfiteatro del parque de la exposicion','America/Lima','candidate'),
('PE','Perú','Lima','C.C. Arena San Marcos','c c arena san marcos','America/Lima','candidate'),
('PE','Perú','Lima','C.C. Javier Prado','c c javier prado','America/Lima','candidate'),
('PR','Puerto Rico','San Juan','Coliseo de Puerto Rico José Miguel Agrelot ("El Choli")','coliseo de puerto rico jose miguel agrelot','America/Puerto_Rico','candidate'),
('PR','Puerto Rico','San Juan','Estadio Hiram Bithorn','estadio hiram bithorn','America/Puerto_Rico','candidate'),
('PR','Puerto Rico','San Juan','Centro de Bellas Artes Luis A. Ferré','centro de bellas artes luis a ferre','America/Puerto_Rico','candidate'),
('PR','Puerto Rico','San Juan','Anfiteatro Tito Puente','anfiteatro tito puente','America/Puerto_Rico','candidate'),
('PR','Puerto Rico','San Juan','Coca-Cola Music Hall (Distrito T-Mobile)','coca cola music hall','America/Puerto_Rico','candidate'),
('DO','República Dominicana','Punta Cana','Hard Rock Hotel & Casino Punta Cana (Explanada/Salones)','hard rock hotel casino punta cana','America/Santo_Domingo','candidate'),
('DO','República Dominicana','Punta Cana','Anfiteatro de Altos de Chavón (La Romana)','anfiteatro de altos de chavon','America/Santo_Domingo','candidate'),
('DO','República Dominicana','Punta Cana','Blue Mall Punta Cana (Área de eventos)','blue mall punta cana','America/Santo_Domingo','candidate'),
('DO','República Dominicana','Santo Domingo','Estadio Olímpico Félix Sánchez','estadio olimpico felix sanchez','America/Santo_Domingo','candidate'),
('DO','República Dominicana','Santo Domingo','Teatro Nacional Eduardo Brito','teatro nacional eduardo brito','America/Santo_Domingo','candidate'),
('DO','República Dominicana','Santo Domingo','Pabellón de Voleibol','pabellon de voleibol','America/Santo_Domingo','candidate'),
('DO','República Dominicana','Santo Domingo','Palacio de los Deportes Virgilio Travieso Soto','palacio de los deportes virgilio travieso soto','America/Santo_Domingo','candidate'),
('DO','República Dominicana','Santo Domingo','Hard Rock Live Santo Domingo','hard rock live santo domingo','America/Santo_Domingo','candidate'),
('UY','Uruguay','Montevideo','Estadio Centenario','estadio centenario','America/Montevideo','candidate'),
('UY','Uruguay','Montevideo','Antel Arena','antel arena','America/Montevideo','candidate'),
('UY','Uruguay','Montevideo','Teatro Solís','teatro solis','America/Montevideo','candidate'),
('UY','Uruguay','Montevideo','Auditorio Nacional del Sodre Dra. Adela Reta','auditorio nacional del sodre dra adela reta','America/Montevideo','candidate'),
('UY','Uruguay','Montevideo','Velódromo Municipal','velodromo municipal','America/Montevideo','candidate'),
('UY','Uruguay','Montevideo','Teatro de Verano Ramón Collazo','teatro de verano ramon collazo','America/Montevideo','candidate'),
('VE','Venezuela','Caracas','Estadio Monumental de Caracas Simón Bolívar','estadio monumental de caracas simon bolivar','America/Caracas','candidate'),
('VE','Venezuela','Caracas','Poliedro de Caracas','poliedro de caracas','America/Caracas','candidate'),
('VE','Venezuela','Caracas','Teatro Teresa Carreño (Sala Ríos Reyna)','teatro teresa carreno','America/Caracas','candidate'),
('VE','Venezuela','Caracas','Concha Acústica de Bello Monte','concha acustica de bello monte','America/Caracas','candidate'),
('VE','Venezuela','Caracas','Estadio Olímpico de la UCV','estadio olimpico de la ucv','America/Caracas','candidate'),
('VE','Venezuela','Caracas','Centro Ciudad Comercial Tamanaco (Terras CCCT)','centro ciudad comercial tamanaco','America/Caracas','candidate')
ON CONFLICT(country,city,venue_key) DO NOTHING;

-- Targets configured for the first real check; no success is claimed at installation.
INSERT INTO public.ge_agenda_sources(name,url,country,city,venue,timezone) VALUES
('Auditorio Nacional','https://www.auditorio.com.mx/cartelera/','MX','Ciudad de México','Auditorio Nacional','America/Mexico_City'),
('OCESA','https://www.ocesa.com.mx/','MX',NULL,NULL,'America/Mexico_City'),
('Movistar Arena Argentina','https://movistararena.com.ar/','AR','Buenos Aires','Movistar Arena','America/Argentina/Buenos_Aires'),
('Teatro Colón','https://teatrocolon.org.ar/','AR','Buenos Aires','Teatro Colón','America/Argentina/Buenos_Aires'),
('Fexpocruz','https://www.fexpocruz.com.bo/','BO','Santa Cruz de la Sierra',NULL,'America/La_Paz'),
('Allianz Parque','https://allianzparque.com.br/','BR','São Paulo','Allianz Parque','America/Sao_Paulo'),
('Scotiabank Arena RSS','https://www.scotiabankarena.com/events/rss','CA','Toronto','Scotiabank Arena','America/Toronto'),
('Movistar Arena Chile','https://www.movistararena.cl/','CL','Santiago','Movistar Arena Santiago','America/Santiago'),
('Municipal de Santiago','https://municipal.cl/','CL','Santiago','Teatro Municipal de Santiago','America/Santiago'),
('Movistar Arena Bogotá','https://movistararena.co/','CO','Bogotá','Movistar Arena Bogotá','America/Bogota'),
('Teatro Metropolitano','https://www.teatrometropolitano.com/','CO','Medellín','Teatro Metropolitano de Medellín','America/Bogota'),
('Teatro Mayor','https://www.teatromayor.org/','CO','Bogotá','Teatro Mayor Julio Mario Santo Domingo','America/Bogota'),
('Teatro Nacional Costa Rica','https://www.teatronacional.go.cr/','CR','San José','Teatro Nacional de Costa Rica','America/Costa_Rica'),
('Teatro Sánchez Aguilar','https://www.teatrosanchezaguilar.org/','EC','Samborondón','Teatro Sánchez Aguilar','America/Guayaquil'),
('Kaseya Center RSS','https://www.kaseyacenter.com/events/rss','US','Miami','Kaseya Center','America/New_York'),
('Crypto.com Arena RSS','https://www.cryptoarena.com/events/rss','US','Los Ángeles','Crypto.com Arena','America/Los_Angeles'),
('United Center','https://www.unitedcenter.com/events/','US','Chicago','United Center','America/Chicago'),
('American Airlines Center RSS','https://www.americanairlinescenter.com/events/rss','US','Dallas','American Airlines Center','America/Chicago'),
('Toyota Center RSS','https://www.toyotacenter.com/events/rss','US','Houston','Toyota Center','America/Chicago'),
('Gran Teatro Nacional','https://granteatronacional.pe/programacion','PE','Lima','Gran Teatro Nacional del Perú','America/Lima'),
('Coliseo de Puerto Rico RSS','https://www.coliseodepuertorico.com/events/rss','PR','San Juan','Coliseo de Puerto Rico José Miguel Agrelot','America/Puerto_Rico'),
('Ministerio de Cultura de Panamá RSS','https://micultura.gob.pa/feed/','PA',NULL,NULL,'America/Panama'),
('Municipalidad de Asunción RSS','https://www.asuncion.gov.py/feed/','PY','Asunción',NULL,'America/Asuncion'),
('Teatro Nacional República Dominicana','https://www.teatronacional.gob.do/','DO','Santo Domingo','Teatro Nacional Eduardo Brito','America/Santo_Domingo'),
('Antel Arena','https://www.antelarena.com.uy/','UY','Montevideo','Antel Arena','America/Montevideo'),
('Teatro Teresa Carreño','https://www.teatroteresacarreno.gob.ve/','VE','Caracas','Teatro Teresa Carreño','America/Caracas')
ON CONFLICT(url) DO NOTHING;

INSERT INTO public.ge_agenda_sources(name,url,country,city,venue,timezone)
VALUES('Estadio Mâs Monumental (River Plate)','https://www.cariverplate.com.ar/el-monumental','AR','Buenos Aires','Estadio Mâs Monumental','America/Argentina/Buenos_Aires') ON CONFLICT(url) DO NOTHING;
UPDATE public.ge_agenda_venues v SET discovery_source_id=s.id,discovery_state='linked',
 discovery_website='https://www.cariverplate.com.ar/el-monumental',discovery_evidence_url='https://www.wikidata.org/wiki/Q276354',
 discovery_checked_at='2026-10-31T21:15:22.462Z'::timestamptz,discovery_next_at=now()+interval '30 days',discovery_error=NULL
FROM public.ge_agenda_sources s WHERE s.url='https://www.cariverplate.com.ar/el-monumental' AND v.country='AR' AND v.city='Buenos Aires' AND v.name='Estadio Mâs Monumental (River Plate)';
INSERT INTO public.ge_agenda_sources(name,url,country,city,venue,timezone)
VALUES('Teatro Colón','https://teatrocolon.org.ar/','AR','Buenos Aires','Teatro Colón','America/Argentina/Buenos_Aires') ON CONFLICT(url) DO NOTHING;
UPDATE public.ge_agenda_venues v SET discovery_source_id=s.id,discovery_state='linked',
 discovery_website='https://teatrocolon.org.ar/',discovery_evidence_url='https://www.wikidata.org/wiki/Q827401',
 discovery_checked_at='2026-10-31T21:15:22.487Z'::timestamptz,discovery_next_at=now()+interval '30 days',discovery_error=NULL
FROM public.ge_agenda_sources s WHERE s.url='https://teatrocolon.org.ar/' AND v.country='AR' AND v.city='Buenos Aires' AND v.name='Teatro Colón';
INSERT INTO public.ge_agenda_sources(name,url,country,city,venue,timezone)
VALUES('Estadio La Bombonera','https://www.bocajuniors.com.ar/la-bombonera','AR','Buenos Aires','Estadio La Bombonera','America/Argentina/Buenos_Aires') ON CONFLICT(url) DO NOTHING;
UPDATE public.ge_agenda_venues v SET discovery_source_id=s.id,discovery_state='linked',
 discovery_website='https://www.bocajuniors.com.ar/la-bombonera',discovery_evidence_url='https://www.wikidata.org/wiki/Q499855',
 discovery_checked_at='2026-10-31T21:15:23.620Z'::timestamptz,discovery_next_at=now()+interval '30 days',discovery_error=NULL
FROM public.ge_agenda_sources s WHERE s.url='https://www.bocajuniors.com.ar/la-bombonera' AND v.country='AR' AND v.city='Buenos Aires' AND v.name='Estadio La Bombonera';
INSERT INTO public.ge_agenda_sources(name,url,country,city,venue,timezone)
VALUES('Teatro Gran Rex','https://teatro-granrex.com.ar/','AR','Buenos Aires','Teatro Gran Rex','America/Argentina/Buenos_Aires') ON CONFLICT(url) DO NOTHING;
UPDATE public.ge_agenda_venues v SET discovery_source_id=s.id,discovery_state='linked',
 discovery_website='https://teatro-granrex.com.ar/',discovery_evidence_url='https://www.wikidata.org/wiki/Q7691917',
 discovery_checked_at='2026-10-31T21:16:18.130Z'::timestamptz,discovery_next_at=now()+interval '30 days',discovery_error=NULL
FROM public.ge_agenda_sources s WHERE s.url='https://teatro-granrex.com.ar/' AND v.country='AR' AND v.city='Buenos Aires' AND v.name='Teatro Gran Rex';
INSERT INTO public.ge_agenda_sources(name,url,country,city,venue,timezone)
VALUES('Centro Cultural Kirchner (CCK)','https://palaciolibertad.gob.ar/','AR','Buenos Aires','Centro Cultural Kirchner','America/Argentina/Buenos_Aires') ON CONFLICT(url) DO NOTHING;
UPDATE public.ge_agenda_venues v SET discovery_source_id=s.id,discovery_state='linked',
 discovery_website='https://palaciolibertad.gob.ar/',discovery_evidence_url='https://www.wikidata.org/wiki/Q19960845',
 discovery_checked_at='2026-10-31T21:16:18.330Z'::timestamptz,discovery_next_at=now()+interval '30 days',discovery_error=NULL
FROM public.ge_agenda_sources s WHERE s.url='https://palaciolibertad.gob.ar/' AND v.country='AR' AND v.city='Buenos Aires' AND v.name='Centro Cultural Kirchner (CCK)';
INSERT INTO public.ge_agenda_sources(name,url,country,city,venue,timezone)
VALUES('Estadio Marcelo Bielsa (Newell''s)','https://www.newellsoldboys.com.ar/sedes/estadio','AR','Rosario','Estadio Marcelo Bielsa','America/Argentina/Buenos_Aires') ON CONFLICT(url) DO NOTHING;
UPDATE public.ge_agenda_venues v SET discovery_source_id=s.id,discovery_state='linked',
 discovery_website='https://www.newellsoldboys.com.ar/sedes/estadio',discovery_evidence_url='https://www.wikidata.org/wiki/Q1369357',
 discovery_checked_at='2026-10-31T21:16:19.407Z'::timestamptz,discovery_next_at=now()+interval '30 days',discovery_error=NULL
FROM public.ge_agenda_sources s WHERE s.url='https://www.newellsoldboys.com.ar/sedes/estadio' AND v.country='AR' AND v.city='Rosario' AND v.name='Estadio Marcelo Bielsa (Newell''s)';
INSERT INTO public.ge_agenda_sources(name,url,country,city,venue,timezone)
VALUES('Estadio Gigante de Arroyito (Rosario Central)','https://www.rosariocentral.com/institucional/el-gigante/','AR','Rosario','Estadio Gigante de Arroyito','America/Argentina/Buenos_Aires') ON CONFLICT(url) DO NOTHING;
UPDATE public.ge_agenda_venues v SET discovery_source_id=s.id,discovery_state='linked',
 discovery_website='https://www.rosariocentral.com/institucional/el-gigante/',discovery_evidence_url='https://www.wikidata.org/wiki/Q713597',
 discovery_checked_at='2026-10-31T21:16:19.675Z'::timestamptz,discovery_next_at=now()+interval '30 days',discovery_error=NULL
FROM public.ge_agenda_sources s WHERE s.url='https://www.rosariocentral.com/institucional/el-gigante/' AND v.country='AR' AND v.city='Rosario' AND v.name='Estadio Gigante de Arroyito (Rosario Central)';
INSERT INTO public.ge_agenda_sources(name,url,country,city,venue,timezone)
VALUES('Estadio MorumBIS','https://www.saopaulofc.net/estrutura/morumbis/','BR','São Paulo','Estadio MorumBIS','America/Sao_Paulo') ON CONFLICT(url) DO NOTHING;
UPDATE public.ge_agenda_venues v SET discovery_source_id=s.id,discovery_state='linked',
 discovery_website='https://www.saopaulofc.net/estrutura/morumbis/',discovery_evidence_url='https://www.wikidata.org/wiki/Q821761',
 discovery_checked_at='2026-10-31T21:16:22.508Z'::timestamptz,discovery_next_at=now()+interval '30 days',discovery_error=NULL
FROM public.ge_agenda_sources s WHERE s.url='https://www.saopaulofc.net/estrutura/morumbis/' AND v.country='BR' AND v.city='São Paulo' AND v.name='Estadio MorumBIS';
INSERT INTO public.ge_agenda_sources(name,url,country,city,venue,timezone)
VALUES('Allianz Parque','https://www.allianzparque.com.br/','BR','São Paulo','Allianz Parque','America/Sao_Paulo') ON CONFLICT(url) DO NOTHING;
UPDATE public.ge_agenda_venues v SET discovery_source_id=s.id,discovery_state='linked',
 discovery_website='https://www.allianzparque.com.br/',discovery_evidence_url='https://www.wikidata.org/wiki/Q4788902',
 discovery_checked_at='2026-10-31T21:16:22.961Z'::timestamptz,discovery_next_at=now()+interval '30 days',discovery_error=NULL
FROM public.ge_agenda_sources s WHERE s.url='https://www.allianzparque.com.br/' AND v.country='BR' AND v.city='São Paulo' AND v.name='Allianz Parque';
INSERT INTO public.ge_agenda_sources(name,url,country,city,venue,timezone)
VALUES('Vibra São Paulo','https://vibrasaopaulo.com/','BR','São Paulo','Vibra São Paulo','America/Sao_Paulo') ON CONFLICT(url) DO NOTHING;
UPDATE public.ge_agenda_venues v SET discovery_source_id=s.id,discovery_state='linked',
 discovery_website='https://vibrasaopaulo.com/',discovery_evidence_url='https://www.wikidata.org/wiki/Q2010303',
 discovery_checked_at='2026-10-31T21:16:23.119Z'::timestamptz,discovery_next_at=now()+interval '30 days',discovery_error=NULL
FROM public.ge_agenda_sources s WHERE s.url='https://vibrasaopaulo.com/' AND v.country='BR' AND v.city='São Paulo' AND v.name='Vibra São Paulo';
INSERT INTO public.ge_agenda_sources(name,url,country,city,venue,timezone)
VALUES('Theatro Municipal de São Paulo','https://www.prefeitura.sp.gov.br/cidade/secretarias/cultura/teatromunicipal','BR','São Paulo','Theatro Municipal de São Paulo','America/Sao_Paulo') ON CONFLICT(url) DO NOTHING;
UPDATE public.ge_agenda_venues v SET discovery_source_id=s.id,discovery_state='linked',
 discovery_website='https://www.prefeitura.sp.gov.br/cidade/secretarias/cultura/teatromunicipal',discovery_evidence_url='https://www.wikidata.org/wiki/Q2297627',
 discovery_checked_at='2026-10-31T21:16:24.170Z'::timestamptz,discovery_next_at=now()+interval '30 days',discovery_error=NULL
FROM public.ge_agenda_sources s WHERE s.url='https://www.prefeitura.sp.gov.br/cidade/secretarias/cultura/teatromunicipal' AND v.country='BR' AND v.city='São Paulo' AND v.name='Theatro Municipal de São Paulo';
INSERT INTO public.ge_agenda_sources(name,url,country,city,venue,timezone)
VALUES('Estadio Pacaembú (Mercado Livre Arena Pacaembú)','https://www.estadiodopacaembu.com.br/','BR','São Paulo','Estadio Pacaembú','America/Sao_Paulo') ON CONFLICT(url) DO NOTHING;
UPDATE public.ge_agenda_venues v SET discovery_source_id=s.id,discovery_state='linked',
 discovery_website='https://www.estadiodopacaembu.com.br/',discovery_evidence_url='https://www.wikidata.org/wiki/Q655175',
 discovery_checked_at='2026-10-31T21:16:24.653Z'::timestamptz,discovery_next_at=now()+interval '30 days',discovery_error=NULL
FROM public.ge_agenda_sources s WHERE s.url='https://www.estadiodopacaembu.com.br/' AND v.country='BR' AND v.city='São Paulo' AND v.name='Estadio Pacaembú (Mercado Livre Arena Pacaembú)';
INSERT INTO public.ge_agenda_sources(name,url,country,city,venue,timezone)
VALUES('Interlagos (Autódromo)','https://autodromodeinterlagos.com.br/','BR','São Paulo','Interlagos','America/Sao_Paulo') ON CONFLICT(url) DO NOTHING;
UPDATE public.ge_agenda_venues v SET discovery_source_id=s.id,discovery_state='linked',
 discovery_website='https://autodromodeinterlagos.com.br/',discovery_evidence_url='https://www.wikidata.org/wiki/Q171387',
 discovery_checked_at='2026-10-31T21:16:24.701Z'::timestamptz,discovery_next_at=now()+interval '30 days',discovery_error=NULL
FROM public.ge_agenda_sources s WHERE s.url='https://autodromodeinterlagos.com.br/' AND v.country='BR' AND v.city='São Paulo' AND v.name='Interlagos (Autódromo)';
INSERT INTO public.ge_agenda_sources(name,url,country,city,venue,timezone)
VALUES('Estadio Maracaná','https://www.suderj.rj.gov.br/maracana.asp','BR','Río de Janeiro','Estadio Maracaná','America/Sao_Paulo') ON CONFLICT(url) DO NOTHING;
UPDATE public.ge_agenda_venues v SET discovery_source_id=s.id,discovery_state='linked',
 discovery_website='https://www.suderj.rj.gov.br/maracana.asp',discovery_evidence_url='https://www.wikidata.org/wiki/Q155174',
 discovery_checked_at='2026-10-31T21:16:25.711Z'::timestamptz,discovery_next_at=now()+interval '30 days',discovery_error=NULL
FROM public.ge_agenda_sources s WHERE s.url='https://www.suderj.rj.gov.br/maracana.asp' AND v.country='BR' AND v.city='Río de Janeiro' AND v.name='Estadio Maracaná';
INSERT INTO public.ge_agenda_sources(name,url,country,city,venue,timezone)
VALUES('Farmasi Arena','https://www.rioarena.com.br/','BR','Río de Janeiro','Farmasi Arena','America/Sao_Paulo') ON CONFLICT(url) DO NOTHING;
UPDATE public.ge_agenda_venues v SET discovery_source_id=s.id,discovery_state='linked',
 discovery_website='https://www.rioarena.com.br/',discovery_evidence_url='https://www.wikidata.org/wiki/Q1507437',
 discovery_checked_at='2026-10-31T21:16:25.907Z'::timestamptz,discovery_next_at=now()+interval '30 days',discovery_error=NULL
FROM public.ge_agenda_sources s WHERE s.url='https://www.rioarena.com.br/' AND v.country='BR' AND v.city='Río de Janeiro' AND v.name='Farmasi Arena';
INSERT INTO public.ge_agenda_sources(name,url,country,city,venue,timezone)
VALUES('Circo Voador','https://www.circovoador.com.br/','BR','Río de Janeiro','Circo Voador','America/Sao_Paulo') ON CONFLICT(url) DO NOTHING;
UPDATE public.ge_agenda_venues v SET discovery_source_id=s.id,discovery_state='linked',
 discovery_website='https://www.circovoador.com.br/',discovery_evidence_url='https://www.wikidata.org/wiki/Q21857414',
 discovery_checked_at='2026-10-31T21:16:26.945Z'::timestamptz,discovery_next_at=now()+interval '30 days',discovery_error=NULL
FROM public.ge_agenda_sources s WHERE s.url='https://www.circovoador.com.br/' AND v.country='BR' AND v.city='Río de Janeiro' AND v.name='Circo Voador';
INSERT INTO public.ge_agenda_sources(name,url,country,city,venue,timezone)
VALUES('Theatro Municipal do Rio de Janeiro','https://www.theatromunicipal.rj.gov.br/','BR','Río de Janeiro','Theatro Municipal do Rio de Janeiro','America/Sao_Paulo') ON CONFLICT(url) DO NOTHING;
UPDATE public.ge_agenda_venues v SET discovery_source_id=s.id,discovery_state='linked',
 discovery_website='https://www.theatromunicipal.rj.gov.br/',discovery_evidence_url='https://www.wikidata.org/wiki/Q1968538',
 discovery_checked_at='2026-10-31T21:16:27.127Z'::timestamptz,discovery_next_at=now()+interval '30 days',discovery_error=NULL
FROM public.ge_agenda_sources s WHERE s.url='https://www.theatromunicipal.rj.gov.br/' AND v.country='BR' AND v.city='Río de Janeiro' AND v.name='Theatro Municipal do Rio de Janeiro';
INSERT INTO public.ge_agenda_sources(name,url,country,city,venue,timezone)
VALUES('Estadio Mineirão','https://estadiomineirao.com.br/','BR','Belo Horizonte','Estadio Mineirão','America/Sao_Paulo') ON CONFLICT(url) DO NOTHING;
UPDATE public.ge_agenda_venues v SET discovery_source_id=s.id,discovery_state='linked',
 discovery_website='https://estadiomineirao.com.br/',discovery_evidence_url='https://www.wikidata.org/wiki/Q910370',
 discovery_checked_at='2026-10-31T21:16:28.016Z'::timestamptz,discovery_next_at=now()+interval '30 days',discovery_error=NULL
FROM public.ge_agenda_sources s WHERE s.url='https://estadiomineirao.com.br/' AND v.country='BR' AND v.city='Belo Horizonte' AND v.name='Estadio Mineirão';
INSERT INTO public.ge_agenda_sources(name,url,country,city,venue,timezone)
VALUES('Arena MRV','https://www.arenamrv.com.br/','BR','Belo Horizonte','Arena MRV','America/Sao_Paulo') ON CONFLICT(url) DO NOTHING;
UPDATE public.ge_agenda_venues v SET discovery_source_id=s.id,discovery_state='linked',
 discovery_website='https://www.arenamrv.com.br/',discovery_evidence_url='https://www.wikidata.org/wiki/Q97177489',
 discovery_checked_at='2026-10-31T21:16:28.276Z'::timestamptz,discovery_next_at=now()+interval '30 days',discovery_error=NULL
FROM public.ge_agenda_sources s WHERE s.url='https://www.arenamrv.com.br/' AND v.country='BR' AND v.city='Belo Horizonte' AND v.name='Arena MRV';
INSERT INTO public.ge_agenda_sources(name,url,country,city,venue,timezone)
VALUES('Estadio Nacional Mané Garrincha','https://estadionacionaldebrasilia.com.br/','BR','Brasilia','Estadio Nacional Mané Garrincha','America/Sao_Paulo') ON CONFLICT(url) DO NOTHING;
UPDATE public.ge_agenda_venues v SET discovery_source_id=s.id,discovery_state='linked',
 discovery_website='https://estadionacionaldebrasilia.com.br/',discovery_evidence_url='https://www.wikidata.org/wiki/Q336088',
 discovery_checked_at='2026-10-31T21:16:28.902Z'::timestamptz,discovery_next_at=now()+interval '30 days',discovery_error=NULL
FROM public.ge_agenda_sources s WHERE s.url='https://estadionacionaldebrasilia.com.br/' AND v.country='BR' AND v.city='Brasilia' AND v.name='Estadio Nacional Mané Garrincha';
NOTIFY pgrst, 'reload schema';
COMMIT;
SELECT count(*) AS recintos,count(distinct country) AS paises,count(distinct(country,city)) AS ciudades,
 count(*) FILTER(WHERE discovery_source_id IS NOT NULL) AS con_fuente_enlazada,
 count(*) FILTER(WHERE discovery_source_id IS NULL AND status<>'inactive') AS pendientes_busqueda
FROM public.ge_agenda_venues;
SELECT public.ge_agenda_schedule_status() AS tarea_agenda;
-- Cada recinto permanece visible en la auditoría, incluidos los que siguen sin eventos.
SELECT value->>'country_name' AS pais,value->>'city' AS ciudad,value->>'name' AS recinto,
 (value->>'events')::int AS eventos_proximos,value->>'discovery_state' AS estado,
 coalesce(value->>'discovery_error',value->>'source_last_error') AS pendiente
FROM jsonb_array_elements(public.ge_agenda_coverage_status()) ORDER BY pais,ciudad,recinto;
