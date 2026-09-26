-- Sahada 0002_cron.sql — requires the pg_cron extension (enable in Supabase dashboard → Database → Extensions).
create extension if not exists pg_cron;

-- Match lifecycle (SPEC §5.3): every 5 minutes.
select cron.schedule('sahada-lifecycle', '*/5 * * * *', $$ select public.run_lifecycle(); $$);

-- Refund worker and push sender are Edge Functions. Schedule them from the Supabase dashboard
-- (Edge Functions → Schedules) or with pg_net + cron, e.g. every 2 minutes:
--   payments-refund-worker, notify
