select cron.schedule(
  'instagram-scheduler-15min',
  '*/15 * * * *',
  $$
  SELECT net.http_post(
    url:='https://project--99f71a17-734c-4383-ba6a-647bb7d9c401.lovable.app/api/public/hooks/instagram-scheduler',
    headers:='{"Content-Type": "application/json"}'::jsonb,
    body:='{}'::jsonb
  ) as request_id;
  $$
);