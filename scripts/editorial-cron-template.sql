-- PLANTILLA DE ACTIVACIÓN, NO EJECUTADA POR CODEX.
-- Aplicar únicamente tras comprobar el piloto y respaldar los jobs actuales.
-- Desactivar por nombre los jobs antiguos VERIFICADOS antes de habilitar este.
-- No se asume que el job 3 corresponde a Glamour & Estilo.
-- Requiere el mismo secreto en Lovable (EDITORIAL_CRON_SECRET) y Supabase Vault
-- (name = editorial_cron_secret). Nunca incluir su valor en este archivo.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM vault.decrypted_secrets
    WHERE name = 'editorial_cron_secret' AND length(decrypted_secret) >= 32
  ) THEN
    RAISE EXCEPTION 'Configurar editorial_cron_secret en Vault antes de activar';
  END IF;
  IF EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'glamour-editorial-verified-12m') THEN
    RAISE EXCEPTION 'El job ya existe: revisar su configuración, no duplicarlo';
  END IF;
END $$;

SELECT cron.schedule(
  'glamour-editorial-verified-12m',
  '*/12 * * * *',
  $job$
    SELECT net.http_post(
      url := 'https://glamouryestilo.com/api/public/hooks/editorial-cycle',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-editorial-key', (
          SELECT decrypted_secret FROM vault.decrypted_secrets
          WHERE name = 'editorial_cron_secret' LIMIT 1
        )
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 180000
    );
  $job$
);
