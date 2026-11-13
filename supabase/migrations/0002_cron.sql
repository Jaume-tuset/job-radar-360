-- JOB RADAR 360 — programación diaria a las 15:00 Europe/Madrid.
-- pg_cron trabaja en UTC: 15:00 Madrid = 14:00 UTC (invierno, CET) o 13:00 UTC (verano, CEST).
-- Se programan AMBAS horas y el endpoint solo ejecuta si en Madrid son las 15:xx → cambio horario resuelto sin tocar nada.
-- Además, a las 15:45 y 16:30 Madrid se lanza un "retry": solo actúa si la ejecución de hoy falló o no existió.
--
-- ANTES de ejecutar este archivo, guarda los secretos en Vault (SQL editor de Supabase):
--   select vault.create_secret('https://TU-APP.vercel.app', 'app_url');
--   select vault.create_secret('EL_MISMO_VALOR_QUE_CRON_SECRET', 'cron_secret');

create extension if not exists pg_cron;
create extension if not exists pg_net;

create or replace function public.trigger_radar(kind text) returns void
language plpgsql security definer set search_path = public as $$
declare
  app_url text := (select decrypted_secret from vault.decrypted_secrets where name = 'app_url');
  secret text := (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret');
begin
  perform net.http_post(
    url := app_url || '/api/cron/daily?kind=' || kind,
    headers := jsonb_build_object('Authorization', 'Bearer ' || secret, 'Content-Type', 'application/json'),
    body := '{}'::jsonb,
    timeout_milliseconds := 5000 -- el job sigue en Vercel aunque pg_net deje de esperar
  );
end $$;
revoke all on function public.trigger_radar(text) from public, anon, authenticated;

select cron.unschedule(jobname) from cron.job where jobname like 'job-radar-%';
select cron.schedule('job-radar-1300utc', '0 13 * * *', $$select public.trigger_radar('cron')$$);
select cron.schedule('job-radar-1400utc', '0 14 * * *', $$select public.trigger_radar('cron')$$);
select cron.schedule('job-radar-retry-a', '45 13,14 * * *', $$select public.trigger_radar('retry')$$);
select cron.schedule('job-radar-retry-b', '30 14,15 * * *', $$select public.trigger_radar('retry')$$);
