BEGIN;
LOCK TABLE public.ge_events IN SHARE ROW EXCLUSIVE MODE;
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

-- Reemplazos verificados; las condiciones evitan sobrescribir cambios concurrentes.
-- Journey
UPDATE public.ge_events AS target SET image_url='https://upload.wikimedia.org/wikipedia/commons/9/9f/Journeymm2002.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled',agenda_image_credit='Dave Golland',agenda_image_license='https://creativecommons.org/licenses/by/3.0',agenda_image_source='https://commons.wikimedia.org/wiki/File%3AJourneymm2002.jpg',agenda_image_caption='Fotografía de archivo de Journey; no corresponde a la presentación anunciada.'
WHERE target.id='97f5c238-6ca0-4259-a40b-49da99a899e9'::uuid AND target.image_url='https://upload.wikimedia.org/wikipedia/commons/3/38/Aynsley_dunbar.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled'
AND NOT EXISTS(SELECT 1 FROM public.ge_events other WHERE other.id<>target.id AND public.ge_agenda_image_key(other.image_url)=public.ge_agenda_image_key('https://upload.wikimedia.org/wikipedia/commons/9/9f/Journeymm2002.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled'));

-- Journey
UPDATE public.ge_events AS target SET image_url='https://upload.wikimedia.org/wikipedia/commons/8/8f/Nealsolo.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled',agenda_image_credit='Dave Golland',agenda_image_license='https://creativecommons.org/licenses/by-sa/3.0',agenda_image_source='https://commons.wikimedia.org/wiki/File%3ANealsolo.jpg',agenda_image_caption='Fotografía de archivo de Journey; no corresponde a la presentación anunciada.'
WHERE target.id='95c741da-62b6-461c-a0af-c327db2f0db4'::uuid AND target.image_url='https://upload.wikimedia.org/wikipedia/commons/3/38/Aynsley_dunbar.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled'
AND NOT EXISTS(SELECT 1 FROM public.ge_events other WHERE other.id<>target.id AND public.ge_agenda_image_key(other.image_url)=public.ge_agenda_image_key('https://upload.wikimedia.org/wikipedia/commons/8/8f/Nealsolo.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled'));

-- Doja Cat
UPDATE public.ge_events AS target SET image_url='https://upload.wikimedia.org/wikipedia/commons/9/9f/Doja_Cat_at_Rock_in_Rio_in_Lisboa_Portugal.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled',agenda_image_credit='Camillia Kazem',agenda_image_license='https://creativecommons.org/licenses/by/3.0',agenda_image_source='https://commons.wikimedia.org/wiki/File%3ADoja_Cat_at_Rock_in_Rio_in_Lisboa_Portugal.jpg',agenda_image_caption='Fotografía de archivo de Doja Cat; no corresponde a la presentación anunciada.'
WHERE target.id='c49bb492-f9d0-4447-b046-923f9ee43745'::uuid AND target.image_url='https://upload.wikimedia.org/wikipedia/commons/7/72/DojaCatO2140624_%2887_of_105%29_%2853792876988%29_%28cropped%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled'
AND NOT EXISTS(SELECT 1 FROM public.ge_events other WHERE other.id<>target.id AND public.ge_agenda_image_key(other.image_url)=public.ge_agenda_image_key('https://upload.wikimedia.org/wikipedia/commons/9/9f/Doja_Cat_at_Rock_in_Rio_in_Lisboa_Portugal.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled'));

-- Doja Cat
UPDATE public.ge_events AS target SET image_url='https://upload.wikimedia.org/wikipedia/commons/0/0e/Doja_Cat_in_2024.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled',agenda_image_credit='Clay Junell from austin, texas',agenda_image_license='https://creativecommons.org/licenses/by-sa/2.0',agenda_image_source='https://commons.wikimedia.org/wiki/File%3ADoja_Cat_in_2024.jpg',agenda_image_caption='Fotografía de archivo de Doja Cat; no corresponde a la presentación anunciada.'
WHERE target.id='a1642158-fa1e-4ad5-a46b-324a1ca3b1a7'::uuid AND target.image_url='https://upload.wikimedia.org/wikipedia/commons/7/72/DojaCatO2140624_%2887_of_105%29_%2853792876988%29_%28cropped%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled'
AND NOT EXISTS(SELECT 1 FROM public.ge_events other WHERE other.id<>target.id AND public.ge_agenda_image_key(other.image_url)=public.ge_agenda_image_key('https://upload.wikimedia.org/wikipedia/commons/0/0e/Doja_Cat_in_2024.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled'));

-- Doja Cat
UPDATE public.ge_events AS target SET image_url='https://upload.wikimedia.org/wikipedia/commons/f/f3/Doja_Cat_at_Billboard_Women_In_Music%2C_March_2022.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled',agenda_image_credit='Authentic Culture Network',agenda_image_license='https://creativecommons.org/licenses/by/3.0',agenda_image_source='https://commons.wikimedia.org/wiki/File%3ADoja_Cat_at_Billboard_Women_In_Music%2C_March_2022.jpg',agenda_image_caption='Fotografía de archivo de Doja Cat; no corresponde a la presentación anunciada.'
WHERE target.id='d06a26a0-596a-4150-8707-d9216bae2106'::uuid AND target.image_url='https://upload.wikimedia.org/wikipedia/commons/7/72/DojaCatO2140624_%2887_of_105%29_%2853792876988%29_%28cropped%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled'
AND NOT EXISTS(SELECT 1 FROM public.ge_events other WHERE other.id<>target.id AND public.ge_agenda_image_key(other.image_url)=public.ge_agenda_image_key('https://upload.wikimedia.org/wikipedia/commons/f/f3/Doja_Cat_at_Billboard_Women_In_Music%2C_March_2022.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled'));

-- Karan Aujla - Postponed
UPDATE public.ge_events AS target SET image_url='https://upload.wikimedia.org/wikipedia/commons/d/d1/Karan_Aujla_Geet.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled',agenda_image_credit='Geetandimachine',agenda_image_license='https://creativecommons.org/licenses/by-sa/4.0',agenda_image_source='https://commons.wikimedia.org/wiki/File%3AKaran_Aujla_Geet.jpg',agenda_image_caption='Fotografía de archivo de Karan Aujla; no corresponde a la presentación anunciada.'
WHERE target.id='0f6d7805-d62f-448f-8f50-5784593e5fb7'::uuid AND target.image_url='https://upload.wikimedia.org/wikipedia/commons/6/65/Karan_Aujla_in_studio.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled'
AND NOT EXISTS(SELECT 1 FROM public.ge_events other WHERE other.id<>target.id AND public.ge_agenda_image_key(other.image_url)=public.ge_agenda_image_key('https://upload.wikimedia.org/wikipedia/commons/d/d1/Karan_Aujla_Geet.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled'));

-- Trans-Siberian Orchestra
UPDATE public.ge_events AS target SET image_url='https://upload.wikimedia.org/wikipedia/commons/0/0d/Trans-Siberian_Orchestra_%282007%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled',agenda_image_credit='minds-eye',agenda_image_license='https://creativecommons.org/licenses/by-sa/2.0',agenda_image_source='https://commons.wikimedia.org/wiki/File%3ATrans-Siberian_Orchestra_(2007).jpg',agenda_image_caption='Fotografía de archivo de Trans-Siberian Orchestra; no corresponde a la presentación anunciada.'
WHERE target.id='91a7d1b6-1808-40a8-bc4c-5b4e83f35072'::uuid AND target.image_url='https://upload.wikimedia.org/wikipedia/commons/c/c0/Trans-Siberian_Orchestra_4.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled'
AND NOT EXISTS(SELECT 1 FROM public.ge_events other WHERE other.id<>target.id AND public.ge_agenda_image_key(other.image_url)=public.ge_agenda_image_key('https://upload.wikimedia.org/wikipedia/commons/0/0d/Trans-Siberian_Orchestra_%282007%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled'));

-- Trans-Siberian Orchestra
UPDATE public.ge_events AS target SET image_url='https://upload.wikimedia.org/wikipedia/commons/b/b4/DavidZTSO2012.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled',agenda_image_credit='Bellminer',agenda_image_license='https://creativecommons.org/licenses/by-sa/3.0',agenda_image_source='https://commons.wikimedia.org/wiki/File%3ADavidZTSO2012.JPG',agenda_image_caption='Fotografía de archivo de Trans-Siberian Orchestra; no corresponde a la presentación anunciada.'
WHERE target.id='1a5b1b1f-afd8-4162-9f16-49d6441f9acf'::uuid AND target.image_url='https://upload.wikimedia.org/wikipedia/commons/c/c0/Trans-Siberian_Orchestra_4.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled'
AND NOT EXISTS(SELECT 1 FROM public.ge_events other WHERE other.id<>target.id AND public.ge_agenda_image_key(other.image_url)=public.ge_agenda_image_key('https://upload.wikimedia.org/wikipedia/commons/b/b4/DavidZTSO2012.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled'));

-- Trans-Siberian Orchestra
UPDATE public.ge_events AS target SET image_url='https://upload.wikimedia.org/wikipedia/commons/7/7d/John_O%27Reilly.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled',agenda_image_credit='Ralph Arvesen',agenda_image_license='https://creativecommons.org/licenses/by/2.0',agenda_image_source='https://commons.wikimedia.org/wiki/File%3AJohn_O''Reilly.jpg',agenda_image_caption='Fotografía de archivo de Trans-Siberian Orchestra; no corresponde a la presentación anunciada.'
WHERE target.id='de0fd9bc-391a-438d-9d1f-0fca755e4aef'::uuid AND target.image_url='https://upload.wikimedia.org/wikipedia/commons/c/c0/Trans-Siberian_Orchestra_4.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled'
AND NOT EXISTS(SELECT 1 FROM public.ge_events other WHERE other.id<>target.id AND public.ge_agenda_image_key(other.image_url)=public.ge_agenda_image_key('https://upload.wikimedia.org/wikipedia/commons/7/7d/John_O%27Reilly.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled'));

-- Don Omar
UPDATE public.ge_events AS target SET image_url='https://upload.wikimedia.org/wikipedia/commons/6/67/Don_Omar_with_his_sunglasses.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled',agenda_image_credit='Lunchbox LP',agenda_image_license='https://creativecommons.org/licenses/by/2.0',agenda_image_source='https://commons.wikimedia.org/wiki/File%3ADon_Omar_with_his_sunglasses.jpg',agenda_image_caption='Fotografía de archivo de Don Omar; no corresponde a la presentación anunciada.'
WHERE target.id='a533bd91-93a9-4216-b789-4f8fd6052369'::uuid AND target.image_url='https://upload.wikimedia.org/wikipedia/commons/c/c8/Don_Omar_-_The_Kingdom_%28Official_Q_%26_A%29.png?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled'
AND NOT EXISTS(SELECT 1 FROM public.ge_events other WHERE other.id<>target.id AND public.ge_agenda_image_key(other.image_url)=public.ge_agenda_image_key('https://upload.wikimedia.org/wikipedia/commons/6/67/Don_Omar_with_his_sunglasses.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled'));

-- Niall Horan
UPDATE public.ge_events AS target SET image_url='https://upload.wikimedia.org/wikipedia/commons/c/c5/Niall_Horan_on_iHeartRadio_Live_Canada_in_2023_%281%29.png?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled',agenda_image_credit='iHeartRadioCA',agenda_image_license='https://creativecommons.org/licenses/by/3.0',agenda_image_source='https://commons.wikimedia.org/wiki/File%3ANiall_Horan_on_iHeartRadio_Live_Canada_in_2023_(1).png',agenda_image_caption='Fotografía de archivo de Niall Horan; no corresponde a la presentación anunciada.'
WHERE target.id='2cd250ae-7ad0-4138-942e-58f2c1cc3fbc'::uuid AND target.image_url='https://upload.wikimedia.org/wikipedia/commons/f/f6/EiXDm9PIkTI.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled'
AND NOT EXISTS(SELECT 1 FROM public.ge_events other WHERE other.id<>target.id AND public.ge_agenda_image_key(other.image_url)=public.ge_agenda_image_key('https://upload.wikimedia.org/wikipedia/commons/c/c5/Niall_Horan_on_iHeartRadio_Live_Canada_in_2023_%281%29.png?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled'));

-- Andrea Bocelli
UPDATE public.ge_events AS target SET image_url='https://upload.wikimedia.org/wikipedia/commons/b/b5/Francoise_de_Clossey%2C_Mauro_Maur_e_Andrea_Bocelli.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled',agenda_image_credit='Musicafotoservizi',agenda_image_license='https://creativecommons.org/licenses/by-sa/3.0',agenda_image_source='https://commons.wikimedia.org/wiki/File%3AFrancoise_de_Clossey%2C_Mauro_Maur_e_Andrea_Bocelli.JPG',agenda_image_caption='Fotografía de archivo de Andrea Bocelli; no corresponde a la presentación anunciada.'
WHERE target.id='38b980c2-7f5f-4cee-9165-7373ab1dfdd2'::uuid AND target.image_url='https://upload.wikimedia.org/wikipedia/commons/c/ce/Adi_Hayat_and_Andrea_Bocelli.webp?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled'
AND NOT EXISTS(SELECT 1 FROM public.ge_events other WHERE other.id<>target.id AND public.ge_agenda_image_key(other.image_url)=public.ge_agenda_image_key('https://upload.wikimedia.org/wikipedia/commons/b/b5/Francoise_de_Clossey%2C_Mauro_Maur_e_Andrea_Bocelli.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled'));

COMMIT;

SELECT count(*) AS grupos_de_fotos_repetidas FROM (SELECT public.ge_agenda_image_key(image_url) FROM public.ge_events WHERE image_url IS NOT NULL GROUP BY public.ge_agenda_image_key(image_url) HAVING count(*)>1) repeats;
