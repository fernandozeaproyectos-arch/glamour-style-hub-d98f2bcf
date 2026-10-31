BEGIN;
-- Private Instagram delivery ledger; no retired tables are used.
CREATE TABLE IF NOT EXISTS public.ge_instagram_jobs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),article_id uuid REFERENCES public.ge_articles(id) ON DELETE SET NULL,
 account_username text NOT NULL,article_snapshot jsonb NOT NULL,caption text NOT NULL,
 feed_state jsonb NOT NULL DEFAULT '{}'::jsonb,story_state jsonb NOT NULL DEFAULT '{}'::jsonb,
 asset_feed text,asset_story text,status text NOT NULL DEFAULT 'pending',last_error text,
 created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(article_id,account_username)
);
CREATE TABLE IF NOT EXISTS public.ge_instagram_control (
 id boolean PRIMARY KEY DEFAULT true CHECK(id),lease_id uuid,lease_until timestamptz,
 next_due_at timestamptz NOT NULL DEFAULT now(),last_started_at timestamptz,last_finished_at timestamptz,last_error text
);
INSERT INTO public.ge_instagram_control(id) VALUES(true) ON CONFLICT DO NOTHING;
ALTER TABLE public.ge_instagram_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ge_instagram_control ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ge_instagram_jobs,public.ge_instagram_control FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.ge_instagram_jobs,public.ge_instagram_control TO service_role;
CREATE OR REPLACE FUNCTION public.ge_claim_instagram_edition(p_run_id uuid)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path=public,pg_temp AS $$
 WITH claimed AS (
 UPDATE public.ge_instagram_control SET lease_id=p_run_id,lease_until=clock_timestamp()+interval '5 minutes',
 next_due_at=date_bin(interval '2 hours',clock_timestamp(),timestamptz '2000-01-01 00:00:00+00')+interval '2 hours',last_started_at=clock_timestamp(),last_error=NULL
 WHERE id=true AND next_due_at<=clock_timestamp() AND (lease_until IS NULL OR lease_until<clock_timestamp()) RETURNING id
 ) SELECT EXISTS(SELECT 1 FROM claimed);
$$;
REVOKE ALL ON FUNCTION public.ge_claim_instagram_edition(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ge_claim_instagram_edition(uuid) TO service_role;
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 VALUES('ge-instagram-assets','ge-instagram-assets',false,8388608,ARRAY['image/jpeg']) ON CONFLICT(id) DO NOTHING;
INSERT INTO public.ge_config(key,value) VALUES('instagram_enabled','false'),('instagram_stories','true') ON CONFLICT(key) DO NOTHING;
CREATE OR REPLACE FUNCTION public.ge_instagram_schedule_status()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT jsonb_build_object('jobs',count(*),'active',coalesce(bool_or(active),false),'schedule',max(schedule))
 FROM cron.job WHERE jobname='v2-instagram' OR command LIKE '%/api/public/hooks/instagram''%';
$$;
REVOKE ALL ON FUNCTION public.ge_instagram_schedule_status() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.ge_instagram_schedule_status() TO service_role;

COMMIT;
-- Run the migration 0015 first, then this schedule. OAuth remains required before publishing.
BEGIN;
DO $$
DECLARE task_id bigint; matches integer; cmd text; old_job record;
BEGIN
 IF to_regclass('public.ge_instagram_jobs') IS NULL THEN RAISE EXCEPTION 'Instala primero 0015_v2_instagram.sql'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.ge_config WHERE key='cron_secret' AND length(value)>0) THEN RAISE EXCEPTION 'Falta el secreto existente del cron'; END IF;
 SELECT count(*),min(jobid) INTO matches,task_id FROM cron.job WHERE jobname='v2-instagram' OR command LIKE '%/api/public/hooks/instagram''%';
 IF matches>1 THEN RAISE EXCEPTION 'Hay tareas duplicadas de Instagram; revisa antes de continuar'; END IF;
 -- Replace previous Instagram schedules without deleting their history; other automation is untouched.
 FOR old_job IN SELECT jobid FROM cron.job WHERE active AND jobname ILIKE '%instagram%' AND jobname<>'v2-instagram' AND jobid IS DISTINCT FROM task_id LOOP
  PERFORM cron.alter_job(old_job.jobid,active:=false);
 END LOOP;
 cmd:=$cmd$SELECT net.http_post(url:='https://glamouryestilo.com/api/public/hooks/instagram',headers:=jsonb_build_object('content-type','application/json','x-cron-secret',(SELECT value FROM public.ge_config WHERE key='cron_secret')),body:='{}'::jsonb,timeout_milliseconds:=240000);$cmd$;
 IF matches=1 THEN PERFORM cron.alter_job(task_id,schedule:='0 */2 * * *',command:=cmd,active:=true);
 ELSE PERFORM cron.schedule('v2-instagram','0 */2 * * *',cmd); END IF;
END $$;
COMMIT;
SELECT jobid,jobname,schedule,active FROM cron.job WHERE jobname='v2-instagram';
