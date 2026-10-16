CREATE TABLE public.github_news_receipts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 file_path text NOT NULL,
 blob_sha text NOT NULL,
 commit_sha text NOT NULL,
 batch_id uuid,
 status text NOT NULL DEFAULT 'pending',
 attempts integer NOT NULL DEFAULT 0,
 lease_token uuid,
 lease_until timestamptz,
 received_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 results jsonb NOT NULL DEFAULT '[]'::jsonb,
 error text,
 UNIQUE(file_path, blob_sha)
);
GRANT ALL ON public.github_news_receipts TO service_role;
ALTER TABLE public.github_news_receipts ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.claim_github_news_receipt(p_path text, p_blob text, p_commit text, p_token uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE claimed uuid;
BEGIN
 INSERT INTO public.github_news_receipts(file_path,blob_sha,commit_sha) VALUES(p_path,p_blob,p_commit) ON CONFLICT(file_path,blob_sha) DO NOTHING;
 UPDATE public.github_news_receipts SET lease_token=p_token,lease_until=now()+interval '10 minutes',updated_at=now()
 WHERE file_path=p_path AND blob_sha=p_blob AND status NOT IN ('complete','blocked') AND attempts<3 AND (lease_until IS NULL OR lease_until<now()) RETURNING id INTO claimed;
 RETURN claimed;
END $$;
REVOKE ALL ON FUNCTION public.claim_github_news_receipt(text,text,text,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_github_news_receipt(text,text,text,uuid) TO service_role;