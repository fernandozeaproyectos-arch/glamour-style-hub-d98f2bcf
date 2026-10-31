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
