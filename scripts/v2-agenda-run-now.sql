-- Una pasada inmediata de la agenda. No crea cron, no cambia noticias ni Instagram.
-- Ejecutar completo en el SQL Editor del proyecto 2.0. No imprime ninguna clave.
BEGIN;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.ge_config WHERE key = 'cron_secret' AND length(value) > 0) THEN
    RAISE EXCEPTION 'No se encontró el secreto interno del cron existente';
  END IF;
END $$;
-- Anticipar solo fuentes sanas y sin reserva activa; respetar errores y esperas de proveedores.
UPDATE public.ge_agenda_sources
SET next_check_at = least(next_check_at, clock_timestamp())
WHERE enabled AND failures = 0
  AND (lease_until IS NULL OR lease_until < clock_timestamp());
SELECT net.http_post(
  url := 'https://glamouryestilo.com/api/public/hooks/agenda',
  headers := jsonb_build_object(
    'content-type', 'application/json',
    'x-cron-secret', (SELECT value FROM public.ge_config WHERE key = 'cron_secret')
  ),
  body := '{}'::jsonb,
  timeout_milliseconds := 240000
) AS solicitud_id;
COMMIT;
-- El ID confirma envío a la cola HTTP, no publicaciones. Verificar luego el informe del motor:
-- SELECT started_at,finished_at,status,report FROM public.ge_agenda_runs ORDER BY started_at DESC LIMIT 2;
