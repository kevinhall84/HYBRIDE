-- Apply only after the V3.3 client is published and worker is deployed.
select cron.schedule('hybride-garmin-v33','*/30 * * * *',$job$
 select net.http_post(
 url:='https://kmxjoksepfifchopocfn.supabase.co/functions/v1/garmin-sync',
 headers:=jsonb_build_object('Content-Type','application/json','x-hybride-cron',(select decrypted_secret from vault.decrypted_secrets where name='hybride_garmin_cron_v33')),
 body:='{}'::jsonb,timeout_milliseconds:=120000
 );
$job$);
