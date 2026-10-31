-- Solo lectura. No devuelve contraseñas, tokens ni comandos del cron.
SELECT jsonb_build_object(
 'programacion',(SELECT jsonb_agg(jsonb_build_object('jobid',jobid,'jobname',jobname,'schedule',schedule,'active',active))
  FROM cron.job WHERE jobname IN ('v2-ingest','v2-agenda')),
 'respuestas_http',(SELECT jsonb_agg(jsonb_build_object('motor',c.key,'request_id',c.value,'http_status',r.status_code,
   'timed_out',r.timed_out,'error',r.error_msg,'response',left(r.content,4000)))
  FROM public.ge_config c LEFT JOIN net._http_response r ON r.id::text=c.value
  WHERE c.key IN ('rss_reactivation_request_id','agenda_reactivation_request_id')),
 'noticias_hoy',(SELECT count(*) FROM public.ge_articles WHERE status='published' AND created_at >=
   ((clock_timestamp() AT TIME ZONE 'America/Bogota')::date::timestamp AT TIME ZONE 'America/Bogota')),
 'ultima_noticia',(SELECT max(created_at) FROM public.ge_articles WHERE status='published'),
 'ultimo_evento',(SELECT max(created_at) FROM public.ge_events),
 'ultima_corrida_noticias',(SELECT to_jsonb(run) FROM
  (SELECT ran_at,items_seen,generated,target,errors FROM public.ge_ingest_runs ORDER BY ran_at DESC LIMIT 1) run),
 'ultima_corrida_agenda',(SELECT to_jsonb(run) FROM
  (SELECT started_at,finished_at,status,report FROM public.ge_agenda_runs ORDER BY started_at DESC LIMIT 1) run)
) AS estado_automatizacion;
