BEGIN;
CREATE TABLE IF NOT EXISTS public.ge_model_applications (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL, city text NOT NULL,
 email text NOT NULL, height_cm numeric NOT NULL CHECK(height_cm BETWEEN 80 AND 250), size text NOT NULL,
 photos text[] NOT NULL CHECK(cardinality(photos) BETWEEN 4 AND 8), video text,
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','contacted','archived')),
 consented_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.ge_model_applications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ge_model_applications FROM anon, authenticated;
GRANT ALL ON public.ge_model_applications TO service_role;
CREATE TABLE IF NOT EXISTS public.ge_model_submission_limits(contact_hash text NOT NULL, day date NOT NULL DEFAULT CURRENT_DATE, PRIMARY KEY(contact_hash,day));
ALTER TABLE public.ge_model_submission_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ge_model_submission_limits FROM anon, authenticated;
GRANT ALL ON public.ge_model_submission_limits TO service_role;
CREATE OR REPLACE FUNCTION public.ge_claim_model_application(contact_hash text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(18201104);
 DELETE FROM ge_model_submission_limits WHERE day < CURRENT_DATE - 7;
 IF (SELECT count(*) FROM ge_model_submission_limits WHERE day=CURRENT_DATE) >= 100 THEN RETURN false; END IF;
 INSERT INTO ge_model_submission_limits(contact_hash) VALUES ($1) ON CONFLICT DO NOTHING;
 RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION public.ge_claim_model_application(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ge_claim_model_application(text) TO service_role;
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES('ge-model-applications','ge-model-applications',false,26214400,ARRAY['image/jpeg','image/png','image/webp','video/mp4','video/webm'])
ON CONFLICT(id) DO UPDATE SET public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
COMMIT;

ALTER TABLE public.ge_model_applications ADD COLUMN IF NOT EXISTS country text;
ALTER TABLE public.ge_model_applications ADD COLUMN IF NOT EXISTS instagram text;

ALTER TABLE public.ge_model_applications
  ADD COLUMN IF NOT EXISTS specialties text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS specialty_other text;

ALTER TABLE public.ge_model_applications
  ADD COLUMN IF NOT EXISTS birth_date date;

BEGIN;
UPDATE storage.buckets SET file_size_limit=2147483648,
 allowed_mime_types=ARRAY['image/jpeg','image/png','image/webp','video/mp4','video/webm','video/quicktime']
 WHERE id='ge-model-applications';
CREATE TABLE IF NOT EXISTS public.ge_model_video_upload_limits (
 contact_hash text NOT NULL, day date NOT NULL DEFAULT CURRENT_DATE,
 attempt integer NOT NULL CHECK(attempt BETWEEN 1 AND 3),
 PRIMARY KEY(contact_hash,day,attempt)
);
ALTER TABLE public.ge_model_video_upload_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ge_model_video_upload_limits FROM anon,authenticated;
GRANT ALL ON public.ge_model_video_upload_limits TO service_role;
CREATE OR REPLACE FUNCTION public.ge_claim_model_video_upload(contact_hash text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE attempt integer;
BEGIN
 IF contact_hash !~ '^[a-f0-9]{64}$' THEN RETURN false; END IF;
 PERFORM pg_advisory_xact_lock(18201104);
 DELETE FROM ge_model_video_upload_limits WHERE day<CURRENT_DATE-7;
 IF (SELECT count(*) FROM ge_model_video_upload_limits WHERE day=CURRENT_DATE)>=100 THEN RETURN false; END IF;
 FOR attempt IN 1..3 LOOP
   INSERT INTO ge_model_video_upload_limits(contact_hash,attempt) VALUES ($1,attempt) ON CONFLICT DO NOTHING;
   IF FOUND THEN RETURN true; END IF;
 END LOOP;
 RETURN false;
END $$;
REVOKE ALL ON FUNCTION public.ge_claim_model_video_upload(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ge_claim_model_video_upload(text) TO service_role;
COMMIT;

ALTER TABLE public.ge_model_applications
  ADD COLUMN IF NOT EXISTS whatsapp text;
