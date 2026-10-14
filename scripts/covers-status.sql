-- Auditoría de solo lectura: no imprime secretos ni URLs firmadas.
SELECT kind,status,count(*) FROM public.cover_jobs GROUP BY kind,status ORDER BY kind,status;
SELECT j.kind,coalesce(a.title,e.name) AS title,j.status,j.last_error,j.attempts,j.next_check_at
FROM public.cover_jobs j LEFT JOIN public.articles a ON j.kind='article' AND a.id=j.entity_id
LEFT JOIN public.agenda_events e ON j.kind='agenda' AND e.id=j.entity_id
WHERE j.status<>'ready' ORDER BY j.next_check_at LIMIT 100;
