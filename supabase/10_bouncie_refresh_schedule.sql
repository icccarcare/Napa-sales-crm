-- Backup for the Bouncie webhook: every 5 minutes ask Bouncie where each car is.
-- Already applied to the live database. The password is read from bouncie_settings, never written here.
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule('bouncie-refresh', '*/5 * * * *', $job$
  select net.http_post(
    url := 'https://qqzhuftybcofnrhkehgb.supabase.co/functions/v1/bouncie-refresh',
    headers := jsonb_build_object('Authorization', (select value from public.bouncie_settings where key = 'webhook_key'), 'Content-Type', 'application/json'),
    body := '{}'::jsonb
  );
$job$);
-- To stop it:  select cron.unschedule('bouncie-refresh');
