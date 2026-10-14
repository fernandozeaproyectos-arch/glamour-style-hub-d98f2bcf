-- Aplicar UNA VEZ después de desplegar la búsqueda ampliada. Conserva las 7 portadas reparadas.
UPDATE public.cover_jobs SET status='pending',attempts=0,next_check_at=now(),last_error=NULL
WHERE status='needs_review' AND last_error IN (
 'cover-no-verified-photo','cover-rights-evidence-required','cover-image-decode-failed',
 'cover-too-large','cover-not-a-raster-photo','cover-commons-not-photographic',
 'cover-commons-rights-unverified'
);
SELECT kind,status,count(*) FROM public.cover_jobs GROUP BY kind,status ORDER BY kind,status;
