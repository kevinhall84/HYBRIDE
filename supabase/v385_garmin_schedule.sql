-- After deploying V3.8.5 worker. Keep the existing job and credential.
-- pg_cron checks the Paris local time BEFORE invoking the worker (DST-safe).
select cron.alter_job(jobid, schedule := '*/5 * * * *', command := $job$
 select net.http_post(
 url:='https://kmxjoksepfifchopocfn.supabase.co/functions/v1/garmin-sync',
 headers:=jsonb_build_object('Content-Type','application/json','x-hybride-cron',(select decrypted_secret from vault.decrypted_secrets where name='hybride_garmin_cron_v33')),
 body:='{}'::jsonb,timeout_milliseconds:=120000
 )
 where (now() at time zone 'Europe/Paris')::time >= time '05:30'
 and (now() at time zone 'Europe/Paris')::time < time '23:30';
$job$) from cron.job where jobname='hybride-garmin-v33';
