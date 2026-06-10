CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Remove old job if exists, then schedule fresh
SELECT cron.unschedule('ingest-news-hourly') WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'ingest-news-hourly');

SELECT cron.schedule(
  'ingest-news-hourly',
  '0 * * * *',
  $$
  SELECT net.http_post(
    url:='https://glamouryestilooficial.lovable.app/api/public/hooks/ingest-news',
    headers:='{"Content-Type": "application/json", "apikey": "sb_publishable_hJtTgMf7kLVyUFPh81t2KA_fzaBhxcQ"}'::jsonb,
    body:='{}'::jsonb
  ) AS request_id;
  $$
);