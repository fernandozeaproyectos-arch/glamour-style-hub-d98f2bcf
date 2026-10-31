-- Solo lectura; consultar después de la petición inmediata o de la próxima pasada.
SELECT jobid,jobname,schedule,active FROM cron.job WHERE jobname='v2-ingest';
SELECT response.id,response.created,response.status_code,response.timed_out,response.error_msg,
 left(response.content,2000) AS respuesta_del_motor
FROM public.ge_config config LEFT JOIN net._http_response response ON response.id=config.value::bigint
WHERE config.key='rss_reactivation_request_id';
SELECT ran_at,items_seen,generated,target,errors FROM public.ge_ingest_runs ORDER BY ran_at DESC LIMIT 10;
SELECT count(*) AS publicadas_hoy_bogota,max(created_at) AS ultima_creacion
FROM public.ge_articles WHERE status='published'
AND created_at >= ((clock_timestamp() AT TIME ZONE 'America/Bogota')::date::timestamp AT TIME ZONE 'America/Bogota');
