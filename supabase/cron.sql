-- Optional: runs scheduled launches, "go live" times and automation rules every 5 minutes.
-- Replace YOUR-APP-URL and YOUR-CRON-SECRET, then run in Supabase SQL Editor.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule(
  'ad-launcher-tick',
  '*/5 * * * *',
  $$ select net.http_post(
       url := 'https://YOUR-APP-URL/api/cron/tick',
       headers := jsonb_build_object('Authorization', 'Bearer YOUR-CRON-SECRET', 'Content-Type', 'application/json'),
       body := '{}'::jsonb,
       timeout_milliseconds := 60000
     ) $$
);
