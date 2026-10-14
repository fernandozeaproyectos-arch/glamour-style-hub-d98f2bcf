-- Portadas comunes para noticias y agenda. Aplicar ANTES del despliegue del código.
BEGIN;
CREATE TABLE IF NOT EXISTS public.cover_assets (
 id text PRIMARY KEY CHECK (id ~ '^[a-f0-9]{64}$'),
 storage_path text NOT NULL, share_path text, content_type text NOT NULL CHECK(content_type IN ('image/jpeg','image/png','image/webp')),
 bytes integer NOT NULL CHECK(bytes BETWEEN 1024 AND 12582912),
 original_url text NOT NULL, source_url text NOT NULL, credit text NOT NULL,
 license text NOT NULL, license_url text NOT NULL DEFAULT '', permission text NOT NULL,
 alt text NOT NULL, checked_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.cover_assets ADD COLUMN IF NOT EXISTS share_path text;
ALTER TABLE public.cover_assets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS cover_assets_admin ON public.cover_assets;
CREATE POLICY cover_assets_admin ON public.cover_assets FOR ALL TO authenticated
 USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
GRANT SELECT,INSERT,UPDATE,DELETE ON public.cover_assets TO authenticated, service_role;
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES('managed-covers','managed-covers',false,12582912,ARRAY['image/jpeg','image/png','image/webp'])
ON CONFLICT(id) DO UPDATE SET public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
DROP POLICY IF EXISTS managed_covers_admin ON storage.objects;
CREATE POLICY managed_covers_admin ON storage.objects FOR ALL TO authenticated
 USING (bucket_id='managed-covers' AND public.has_role(auth.uid(),'admin'))
 WITH CHECK (bucket_id='managed-covers' AND public.has_role(auth.uid(),'admin'));
-- A restrictive guard prevents an older broad storage policy from opening this new bucket.
DROP POLICY IF EXISTS managed_covers_guard ON storage.objects;
CREATE POLICY managed_covers_guard ON storage.objects AS RESTRICTIVE FOR ALL TO anon,authenticated
 USING (bucket_id<>'managed-covers' OR coalesce(public.has_role(auth.uid(),'admin'),false))
 WITH CHECK (bucket_id<>'managed-covers' OR coalesce(public.has_role(auth.uid(),'admin'),false));
CREATE TABLE IF NOT EXISTS public.cover_jobs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 kind text NOT NULL CHECK(kind IN ('article','agenda')), entity_id uuid NOT NULL,
 next_check_at timestamptz NOT NULL DEFAULT now(), attempts integer NOT NULL DEFAULT 0,
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','working','ready','needs_review')),
 last_error text, UNIQUE(kind,entity_id)
);
ALTER TABLE public.cover_jobs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS cover_jobs_admin ON public.cover_jobs;
CREATE POLICY cover_jobs_admin ON public.cover_jobs FOR ALL TO authenticated
 USING (public.has_role(auth.uid(),'admin')) WITH CHECK(public.has_role(auth.uid(),'admin'));
GRANT SELECT,INSERT,UPDATE,DELETE ON public.cover_jobs TO authenticated,service_role;
CREATE INDEX IF NOT EXISTS cover_jobs_due ON public.cover_jobs(next_check_at) WHERE status IN ('pending','working');
CREATE OR REPLACE FUNCTION public.claim_cover_jobs(batch_size integer DEFAULT 4)
RETURNS SETOF public.cover_jobs LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF coalesce(auth.role(),'') <> 'service_role' AND NOT coalesce(public.has_role(auth.uid(),'admin'),false)
 THEN RAISE EXCEPTION 'admin required'; END IF;
 RETURN QUERY UPDATE public.cover_jobs j SET status='working',next_check_at=now()+interval '10 minutes',attempts=j.attempts+1
 WHERE j.id IN (SELECT q.id FROM public.cover_jobs q WHERE q.status IN ('pending','working') AND q.next_check_at<=now()
 ORDER BY q.next_check_at,q.id FOR UPDATE SKIP LOCKED LIMIT greatest(1,least(batch_size,10))) RETURNING j.*;
END $$;
REVOKE ALL ON FUNCTION public.claim_cover_jobs(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_cover_jobs(integer) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.cover_is_published(asset_id text)
RETURNS boolean LANGUAGE sql SECURITY DEFINER STABLE SET search_path=public AS $$
 SELECT asset_id ~ '^[a-f0-9]{64}$' AND (
 EXISTS(SELECT 1 FROM public.articles WHERE is_published AND cover_image_url='https://glamouryestilo.com/api/public/covers/'||asset_id)
 OR EXISTS(SELECT 1 FROM public.agenda_events e JOIN public.agenda_venues v ON v.id=e.venue_id
 WHERE e.is_published AND v.is_verified AND e.image_url='https://glamouryestilo.com/api/public/covers/'||asset_id)
 );
$$;
REVOKE ALL ON FUNCTION public.cover_is_published(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cover_is_published(text) TO service_role;
CREATE OR REPLACE FUNCTION public.queue_cover_job() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE k text; url text;
BEGIN
 IF TG_TABLE_NAME='articles' THEN k:='article';url:=NEW.cover_image_url;
 ELSE k:='agenda';url:=NEW.image_url; END IF;
 IF TG_OP='UPDATE' AND (CASE WHEN k='article' THEN to_jsonb(OLD)->>'cover_image_url' ELSE to_jsonb(OLD)->>'image_url' END) IS NOT DISTINCT FROM url
 AND OLD.is_published IS NOT DISTINCT FROM NEW.is_published
 AND (k='article' OR (
   (to_jsonb(OLD)->'artists') IS NOT DISTINCT FROM (to_jsonb(NEW)->'artists')
   AND (to_jsonb(OLD)->'image_permission') IS NOT DISTINCT FROM (to_jsonb(NEW)->'image_permission')
   AND (to_jsonb(OLD)->'image_source_url') IS NOT DISTINCT FROM (to_jsonb(NEW)->'image_source_url')
 )) THEN RETURN NEW; END IF;
 IF NEW.is_published AND coalesce(url,'') !~ '^https://glamouryestilo.com/api/public/covers/[a-f0-9]{64}$' THEN
 INSERT INTO public.cover_jobs(kind,entity_id) VALUES(k,NEW.id)
 ON CONFLICT(kind,entity_id) DO UPDATE SET status='pending',next_check_at=now(),attempts=0,last_error=NULL;
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS queue_article_cover ON public.articles;
CREATE TRIGGER queue_article_cover AFTER INSERT OR UPDATE ON public.articles FOR EACH ROW EXECUTE FUNCTION public.queue_cover_job();
DROP TRIGGER IF EXISTS queue_agenda_cover ON public.agenda_events;
CREATE TRIGGER queue_agenda_cover AFTER INSERT OR UPDATE ON public.agenda_events FOR EACH ROW EXECUTE FUNCTION public.queue_cover_job();
INSERT INTO public.cover_jobs(kind,entity_id)
SELECT 'article',id FROM public.articles WHERE is_published
UNION ALL SELECT 'agenda',id FROM public.agenda_events WHERE is_published
ON CONFLICT(kind,entity_id) DO NOTHING;
COMMIT;
-- Pendientes; no lee tokens ni claves.
SELECT kind,status,count(*) FROM public.cover_jobs GROUP BY kind,status ORDER BY kind,status;
