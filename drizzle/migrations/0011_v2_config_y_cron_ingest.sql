-- Tabla privada de configuración del motor 2.0 (solo service_role).
CREATE TABLE IF NOT EXISTS public.ge_config (
  key text PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.ge_config TO service_role;
ALTER TABLE public.ge_config ENABLE ROW LEVEL SECURITY;

-- Secreto del cron generado en la propia base (no se expone al cliente).
INSERT INTO public.ge_config (key, value)
VALUES ('cron_secret', gen_random_uuid()::text)
ON CONFLICT (key) DO NOTHING;

-- Tarea automática del motor 2.0: ingesta RSS + agenda + revista cada 4 h.
SELECT cron.schedule(
  'v2-ingest',
  '17 */4 * * *',
  $$SELECT net.http_post(
    url := 'https://glamouryestilo.com/api/public/hooks/ingest',
    headers := jsonb_build_object(
      'content-type', 'application/json',
      'x-cron-secret', (SELECT value FROM public.ge_config WHERE key = 'cron_secret')
    ),
    body := '{}'::jsonb
  )$$
);