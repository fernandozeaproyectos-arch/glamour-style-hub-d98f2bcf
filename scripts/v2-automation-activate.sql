-- ACTIVACIÓN 2.0: agenda independiente + recuperación del RSS de noticias.
-- Ejecutar después de publicar la versión actual en Lovable.
-- Máximo habitual 50/día; excepción autorizada de 65 solo el 30 de octubre de 2026 Bogotá. Reutiliza los secretos existentes.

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

COMMIT;
-- Reuse the existing private cron secret; exactly one independent agenda job.
BEGIN;
DO $$
DECLARE matches integer;task_id bigint;cmd text;
BEGIN
 IF to_regclass('public.ge_agenda_sources') IS NULL THEN RAISE EXCEPTION 'Instala primero la migración de agenda 2.0'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.ge_config WHERE key='cron_secret' AND length(value)>0) THEN RAISE EXCEPTION 'Falta el secreto existente del cron'; END IF;
 SELECT count(*),min(jobid) INTO matches,task_id FROM cron.job WHERE jobname='v2-agenda' OR (command LIKE '%/api/public/hooks/agenda''%' OR command LIKE '%/api/public/hooks/agenda"%' OR command LIKE '%/api/public/hooks/agenda?%');
 IF matches>1 THEN RAISE EXCEPTION 'Hay % tareas de agenda; revisa duplicados antes de continuar',matches; END IF;
 cmd:=$cmd$SELECT net.http_post(url:='https://glamouryestilo.com/api/public/hooks/agenda',headers:=jsonb_build_object('content-type','application/json','x-cron-secret',(SELECT value FROM public.ge_config WHERE key='cron_secret')),body:='{}'::jsonb,timeout_milliseconds:=240000);$cmd$;
 IF matches=1 THEN PERFORM cron.alter_job(task_id,schedule:='*/30 * * * *',command:=cmd,active:=true);
 ELSE PERFORM cron.schedule('v2-agenda','*/30 * * * *',cmd); END IF;
END $$;
COMMIT;
SELECT jobid,jobname,schedule,active FROM cron.job WHERE jobname='v2-agenda' OR (command LIKE '%/api/public/hooks/agenda''%' OR command LIKE '%/api/public/hooks/agenda"%' OR command LIKE '%/api/public/hooks/agenda?%');


-- Instalación de cupos + reactivación + solicitud inmediata. No elimina noticias.
BEGIN;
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

COMMIT;
-- Reactiva únicamente el RSS de noticias 2.0. No muestra secretos.
-- Mantiene el cupo diario aprobado; ejecutar un cron no elimina ese límite.
BEGIN;
DO $$
DECLARE target_id bigint; candidate record; command_sql text; request_id bigint;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.ge_config WHERE key='cron_secret' AND length(value)>0) THEN
  RAISE EXCEPTION 'Falta la configuración privada existente del cron';
 END IF;
 SELECT jobid INTO target_id FROM cron.job WHERE jobname='v2-ingest' LIMIT 1;
 IF target_id IS NULL THEN
  SELECT min(jobid) INTO target_id FROM cron.job
  WHERE command LIKE '%/api/public/hooks/ingest''%' OR command LIKE '%/api/public/hooks/ingest"%' OR command LIKE '%/api/public/hooks/ingest?%';
 END IF;
 command_sql:=$cmd$SELECT net.http_post(url:='https://glamouryestilo.com/api/public/hooks/ingest',headers:=jsonb_build_object('content-type','application/json','x-cron-secret',(SELECT value FROM public.ge_config WHERE key='cron_secret')),body:='{}'::jsonb,timeout_milliseconds:=240000);$cmd$;
 IF target_id IS NULL THEN target_id:=cron.schedule('v2-ingest','*/30 * * * *',command_sql);
 ELSE PERFORM cron.alter_job(target_id,schedule:='*/30 * * * *',command:=command_sql,active:=true);END IF;
 -- Retain history but disable duplicate jobs for this exact v2 news endpoint only.
 FOR candidate IN SELECT jobid FROM cron.job WHERE jobid<>target_id AND
 (command LIKE '%/api/public/hooks/ingest''%' OR command LIKE '%/api/public/hooks/ingest"%' OR command LIKE '%/api/public/hooks/ingest?%') LOOP
  PERFORM cron.alter_job(candidate.jobid,active:=false);
 END LOOP;
 SELECT net.http_post(url:='https://glamouryestilo.com/api/public/hooks/ingest',headers:=jsonb_build_object('content-type','application/json','x-cron-secret',(SELECT value FROM public.ge_config WHERE key='cron_secret')),body:='{}'::jsonb,timeout_milliseconds:=240000) INTO request_id;
 INSERT INTO public.ge_config(key,value)VALUES('rss_reactivation_request_id',request_id::text)
 ON CONFLICT(key)DO UPDATE SET value=excluded.value,updated_at=clock_timestamp();
END $$;
COMMIT;
SELECT jobid,jobname,schedule,active FROM cron.job WHERE jobname='v2-ingest';
SELECT count(*) AS publicadas_hoy_bogota FROM public.ge_articles WHERE status='published'
 AND created_at >= ((clock_timestamp() AT TIME ZONE 'America/Bogota')::date::timestamp AT TIME ZONE 'America/Bogota');
-- A request ID confirms enqueueing only. Check the actual response using v2-rss-check.sql.
SELECT value AS solicitud_inmediata FROM public.ge_config WHERE key='rss_reactivation_request_id';
