SELECT cron.unschedule('ingest-news-every-6h');
SELECT cron.schedule(
  'ingest-news-every-3h',
  '0 */3 * * *',
  $$
  SELECT net.http_post(
    url:='https://project--f049d4c1-94e4-4fe3-bdf3-53fa2d330809.lovable.app/api/public/hooks/ingest-news',
    headers:='{"Content-Type": "application/json"}'::jsonb,
    body:='{}'::jsonb
  ) AS request_id;
  $$
);