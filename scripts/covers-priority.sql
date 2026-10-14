-- Prioriza la portada actual del portal antes del archivo histórico.
-- No modifica artículos, eventos, permisos ni programación de cron.
CREATE OR REPLACE FUNCTION public.claim_cover_jobs(batch_size integer DEFAULT 4)
RETURNS SETOF public.cover_jobs LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF coalesce(auth.role(),'') <> 'service_role' AND NOT coalesce(public.has_role(auth.uid(),'admin'),false)
 THEN RAISE EXCEPTION 'admin required'; END IF;
 RETURN QUERY UPDATE public.cover_jobs j
 SET status='working',next_check_at=now()+interval '10 minutes',attempts=j.attempts+1
 WHERE j.id IN (
 SELECT q.id FROM public.cover_jobs q
 LEFT JOIN public.articles a ON q.kind='article' AND a.id=q.entity_id
 LEFT JOIN public.agenda_events e ON q.kind='agenda' AND e.id=q.entity_id
 WHERE q.status IN ('pending','working') AND q.next_check_at<=now()
 ORDER BY CASE
 WHEN q.kind='article' AND a.published_at>=now()-interval '7 days' THEN 0
 WHEN q.kind='agenda' AND (jsonb_array_length(coalesce(to_jsonb(e)->'artists','[]'::jsonb))>0 OR to_jsonb(e)->>'category'='concert') THEN 1
 WHEN q.kind='agenda' THEN 2 ELSE 3 END,
 coalesce(a.published_at,e.verified_at) DESC NULLS LAST,q.next_check_at,q.id
 FOR UPDATE OF q SKIP LOCKED LIMIT greatest(1,least(batch_size,32))
 ) RETURNING j.*;
END $$;
REVOKE ALL ON FUNCTION public.claim_cover_jobs(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_cover_jobs(integer) TO authenticated,service_role;
