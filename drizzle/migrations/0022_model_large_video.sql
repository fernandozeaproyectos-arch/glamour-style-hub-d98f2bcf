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
